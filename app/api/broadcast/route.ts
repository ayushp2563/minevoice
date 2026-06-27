import OpenAI from "openai";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";

import db from "@/lib/db";

const MODEL = "meta/llama-3.1-70b-instruct";
const FALLBACK_MODELS = [
  MODEL,
  "nvidia/llama-3.1-nemotron-ultra-253b-v1",
];
const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
const SYSTEM_PROMPT =
  "You are the emergency coordinator for Vale/Glencore underground mine in Sudbury, Ontario. You have real-time data about workers underground and exit routes. Generate a specific, actionable evacuation plan.\n\nRules:\n- Address workers by their actual level/zone\n- Give specific exit routes with directions\n- Include special instructions for deaf workers (visual signals, buddy system)\n- Number each step clearly\n- Keep each step under 25 words\n- End with muster point confirmation instruction\n- Cite Ontario Reg 854 emergency provisions";

type BroadcastRequest = {
  hazard_type?: string;
  zones?: string[];
};

type WorkerRow = {
  worker_id: string;
  name: string;
  level: string;
  zone: string;
  is_deaf: boolean | number;
} & RowDataPacket;

type ExitRow = {
  level: string;
  exit_name: string;
  direction: string;
  distance_meters: number;
  is_primary: boolean | number;
} & RowDataPacket;

type ActiveIncidentRow = {
  location: string;
  description: string;
  severity: number;
  ai_recommendation: string;
} & RowDataPacket;

type BroadcastContext = {
  hazard_type: string;
  affected_zones: string[];
  workers_count: number;
  workers: Array<{
    id: string;
    name: string;
    level: string;
    zone: string;
    location: string;
    is_deaf: boolean;
  }>;
  exits: ExitRow[];
  active_incidents: ActiveIncidentRow[];
};

export async function POST(request: Request) {
  const { hazard_type, zones } = (await request.json()) as BroadcastRequest;
  const selectedZones = Array.isArray(zones) && zones.length > 0 ? zones : ["All Zones"];
  const hazardType = hazard_type?.trim() || "Emergency";
  const realContext = await loadBroadcastContext(hazardType, selectedZones);
  const deafWorkers = realContext.workers
    .filter((worker) => worker.is_deaf)
    .map((worker) => worker.name);

  if (!process.env.NVIDIA_API_KEY || process.env.NVIDIA_API_KEY === "your_key_here") {
    return NextResponse.json({
      plan: fallbackPlan(hazardType, selectedZones, realContext.exits),
      workers_count: realContext.workers_count,
      workers: realContext.workers,
      deaf_workers: deafWorkers,
      zones: selectedZones,
      exits: realContext.exits,
      hazard_type: hazardType,
      generated_at: new Date().toISOString(),
      source: "mock",
    });
  }

  const client = new OpenAI({
    apiKey: process.env.NVIDIA_API_KEY,
    baseURL: NVIDIA_BASE_URL,
  });

  try {
    const completion = await createBroadcastCompletion(client, realContext);
    const plan = completion.choices[0]?.message.content?.trim();

    return NextResponse.json({
      plan: plan || fallbackPlan(hazardType, selectedZones, realContext.exits),
      workers_count: realContext.workers_count,
      workers: realContext.workers,
      deaf_workers: deafWorkers,
      zones: selectedZones,
      exits: realContext.exits,
      hazard_type: hazardType,
      generated_at: new Date().toISOString(),
      source: "nemotron",
    });
  } catch (error) {
    console.error("Broadcast plan generation failed", error);
    return NextResponse.json({
      plan: fallbackPlan(hazardType, selectedZones, realContext.exits),
      workers_count: realContext.workers_count,
      workers: realContext.workers,
      deaf_workers: deafWorkers,
      zones: selectedZones,
      exits: realContext.exits,
      hazard_type: hazardType,
      generated_at: new Date().toISOString(),
      source: "mock",
    });
  }
}

async function loadBroadcastContext(hazardType: string, zones: string[]): Promise<BroadcastContext> {
  try {
    const levels = zonesForSql(zones);
    const placeholders = levels.map(() => "?").join(", ");
    const [workers] = await db.query<WorkerRow[]>(
      `SELECT worker_id, name, level, zone, is_deaf
       FROM workers_underground
       WHERE status = 'underground'
       AND level IN (${placeholders})`,
      levels,
    );
    const [exits] = await db.query<ExitRow[]>(
      `SELECT level, exit_name, direction, distance_meters, is_primary
       FROM mine_exits
       WHERE level IN (${placeholders})
       ORDER BY is_primary DESC, distance_meters ASC`,
      levels,
    );
    const [incidents] = await db.query<ActiveIncidentRow[]>(
      `SELECT location, description, severity, ai_recommendation
       FROM incidents
       WHERE status = 'open'
       AND severity >= 4
       ORDER BY severity DESC
       LIMIT 5`,
    );
    const mappedWorkers = workers.map((worker) => ({
      id: worker.worker_id,
      name: worker.name,
      level: worker.level,
      zone: worker.zone,
      location: `${worker.level} - ${worker.zone}`,
      is_deaf: worker.is_deaf === true || worker.is_deaf === 1,
    }));

    return {
      hazard_type: hazardType,
      affected_zones: zones,
      workers_count: workers.length,
      workers: mappedWorkers,
      exits,
      active_incidents: incidents,
    };
  } catch (error) {
    console.error("Failed to load broadcast context", error);
    return {
      hazard_type: hazardType,
      affected_zones: zones,
      workers_count: 0,
      workers: [],
      exits: [],
      active_incidents: [],
    };
  }
}

async function createBroadcastCompletion(
  client: OpenAI,
  realContext: BroadcastContext,
) {
  let lastError: unknown;
  const deafWorkers = realContext.workers.filter((worker) => worker.is_deaf);
  const userMessage = [
    `EMERGENCY: ${realContext.hazard_type} detected.`,
    "",
    `Workers underground: ${realContext.workers_count} workers`,
    `Locations: ${realContext.workers.map((worker) => worker.location).join(", ") || "Unknown"}`,
    `Deaf workers: ${deafWorkers.map((worker) => worker.name).join(", ") || "None"}`,
    "",
    "Available exits:",
    realContext.exits
      .map((exit) => `${exit.level}: ${exit.exit_name} (${exit.direction}, ${exit.distance_meters}m)`)
      .join("\n") || "No exits available in system.",
    "",
    "Active hazards:",
    realContext.active_incidents
      .map((incident) => `${incident.location}: ${incident.description}`)
      .join("\n") || "No active hazards listed.",
    "",
    "Generate evacuation plan now.",
  ].join("\n");

  for (const model of FALLBACK_MODELS) {
    try {
      return await client.chat.completions.create({
        model,
        temperature: 0.2,
        max_tokens: 350,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
      });
    } catch (error) {
      lastError = error;
      console.error("Broadcast model failed", {
        model,
        message: error instanceof Error ? error.message : undefined,
      });
    }
  }

  throw lastError;
}

function fallbackPlan(hazardType: string, zones: string[], exits: ExitRow[]) {
  const primaryExit = exits[0];
  const exitInstruction = primaryExit
    ? `Use ${primaryExit.exit_name}, ${primaryExit.direction}, ${primaryExit.distance_meters} meters away.`
    : "Move calmly to the nearest marked refuge or exit route.";

  return [
    `ATTENTION ALL WORKERS IN ${zones.join(", ")}.`,
    `1. Stop work immediately due to ${hazardType}.`,
    `2. ${exitInstruction}`,
    "3. Use visual signals and buddy checks for deaf workers.",
    "4. Avoid affected tunnels, shafts, and equipment areas.",
    "5. Confirm all workers at the muster point before re-entry.",
  ].join("\n");
}

function zonesForSql(zones: string[]) {
  const filtered = zones.filter((zone) => zone !== "All Zones");
  return filtered.length > 0 ? filtered : ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5", "Surface", "Shaft"];
}
