import OpenAI from "openai";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";

import db from "@/lib/db";
import { ensureDatabase } from "@/lib/db-init";
import { mockIncidents } from "@/lib/incidents";
import type { Incident, SafetyProtocol } from "@/lib/types";

const MODEL = "meta/llama-3.1-70b-instruct";
const FALLBACK_MODELS = [
  MODEL,
  "nvidia/llama-3.1-nemotron-ultra-253b-v1",
];
const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
const NVIDIA_ENDPOINT = "/chat/completions";
const SYSTEM_PROMPT =
  "You are a mining safety expert. Given a hazard report, assess severity 1-5 and recommend immediate action based on Ontario mining safety regulations.";

type ProtocolRow = SafetyProtocol & RowDataPacket;
type IncidentRow = Omit<Incident, "created_at"> & {
  created_at: string | Date;
} & RowDataPacket;

export async function POST(request: Request) {
  const body = (await request.json()) as { text?: string; transcription?: string };
  const text = body.text ?? body.transcription;

  if (!text?.trim()) {
    return NextResponse.json(
      { error: "transcription text is required" },
      { status: 400 },
    );
  }

  const context = await loadRagContext(text);
  const apiKey = process.env.NVIDIA_API_KEY;

  if (!apiKey || apiKey === "your_key_here") {
    return NextResponse.json({
      ...heuristicAnalysis(text),
      similar_incidents: context.similarIncidents,
      source: "mock",
    });
  }

  const client = new OpenAI({
    apiKey,
    baseURL: NVIDIA_BASE_URL,
    fetch: async (input, init) => {
      console.log("NVIDIA REQUEST URL:", getRequestUrl(input));
      return fetch(input, init);
    },
  });

  try {
    console.log("ENV CHECK:", {
      hasNvidiaKey: !!process.env.NVIDIA_API_KEY,
      keyPrefix: process.env.NVIDIA_API_KEY?.slice(0, 10),
      model: MODEL,
    });
    console.log("NVIDIA REQUEST CONFIG:", {
      baseURL: NVIDIA_BASE_URL,
      model: MODEL,
      endpoint: NVIDIA_ENDPOINT,
      expectedUrl: `${NVIDIA_BASE_URL}${NVIDIA_ENDPOINT}`,
    });
    console.log("NVIDIA KEY:", process.env.NVIDIA_API_KEY?.slice(0, 10));
    console.log("Calling Nemotron...");
    const completion = await createCompletionWithFallback(client, {
      text,
      protocols: context.protocols,
      similarIncidents: context.similarIncidents,
    });

    const content = completion.choices[0]?.message.content ?? "{}";
    const parsed = parseAnalysis(content, text);

    return NextResponse.json({
      severity: parsed.severity,
      recommendation: parsed.recommendation,
      regulation_ref: parsed.regulation_ref,
      hazard_type: parsed.hazard_type,
      location: parsed.location,
      similar_incidents: context.similarIncidents,
      source: "nemotron",
    });
  } catch (err) {
    console.error("NEMOTRON FULL ERROR:", {
      message: err instanceof Error ? err.message : undefined,
      status: getErrorProperty(err, "status"),
      code: getErrorProperty(err, "code"),
      response: getNestedErrorProperty(err, ["response", "data"]),
    });
    console.error("Nemotron error:", JSON.stringify(serializeError(err), null, 2));
    return NextResponse.json({
      ...heuristicAnalysis(text),
      similar_incidents: context.similarIncidents,
      source: "mock",
    });
  }
}

async function loadRagContext(text: string) {
  try {
    await ensureDatabase();
    const terms = analysisTerms(text);
    const protocolTerms = terms.length > 0 ? terms : ["general"];

    const [protocols] = await db.query<ProtocolRow[]>(
      `SELECT * FROM safety_protocols
       WHERE ${protocolTerms.map(() => "LOWER(hazard_type) LIKE ? OR LOWER(protocol) LIKE ?").join(" OR ")}
       ORDER BY id
       LIMIT 10`,
      protocolTerms.flatMap((term) => [`%${term}%`, `%${term}%`]),
    );
    const [matchedIncidents] =
      terms.length > 0
        ? await db.query<IncidentRow[]>(
            `SELECT * FROM incidents
             WHERE ${terms.map(() => "LOWER(location) LIKE ? OR LOWER(description) LIKE ?").join(" OR ")}
             ORDER BY severity DESC, created_at DESC
             LIMIT 3`,
            terms.flatMap((term) => [`%${term}%`, `%${term}%`]),
          )
        : [[] as IncidentRow[]];
    return {
      protocols: protocols.length > 0 ? protocols : [],
      similarIncidents: matchedIncidents.map((incident) => ({
        ...incident,
        created_at:
          incident.created_at instanceof Date
            ? incident.created_at.toISOString()
            : String(incident.created_at),
      })),
    };
  } catch (error) {
    console.error("Failed to load RAG context", error);
    return {
      protocols: [],
      similarIncidents: mockIncidents.slice(0, 3),
    };
  }
}

async function createCompletionWithFallback(
  client: OpenAI,
  context: {
    text: string;
    protocols: SafetyProtocol[];
    similarIncidents: Incident[];
  },
) {
  let lastError: unknown;

  for (const model of FALLBACK_MODELS) {
    try {
      console.log("Trying NVIDIA model:", model);
      const completion = await client.chat.completions.create({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              "Return strict JSON with keys: severity, recommendation.",
              "Also include keys: regulation_ref, hazard_type, location.",
              "Pick the most relevant Ontario Reg 854 reference from the safety context.",
              `Hazard report: ${context.text}`,
              `Safety protocol context: ${JSON.stringify(context.protocols)}`,
              `Matched incident context: ${JSON.stringify(context.similarIncidents)}`,
            ].join("\n\n"),
          },
        ],
      });

      console.log("NVIDIA model succeeded:", model);
      return completion;
    } catch (error) {
      lastError = error;
      console.error("NVIDIA model failed:", {
        model,
        message: error instanceof Error ? error.message : undefined,
        status: getErrorProperty(error, "status"),
      });
    }
  }

  throw lastError;
}

function heuristicAnalysis(text: string) {
  const normalized = text.toLowerCase();
  const hazard = classifyHazard(normalized);

  return {
    severity: hazard.severity,
    recommendation: hazard.recommendation,
    regulation_ref: hazard.regulation_ref,
    hazard_type: hazard.hazard_type,
    location: extractLocation(text),
  };
}

function analysisTerms(text: string) {
  const normalized = text.toLowerCase();
  const terms = new Set<string>();

  for (const term of [
    "rock",
    "rockfall",
    "roof",
    "collapse",
    "ground",
    "gas",
    "smell",
    "ventilation",
    "electrical",
    "water",
    "flood",
    "fire",
  ]) {
    if (normalized.includes(term)) {
      terms.add(term);
    }
  }

  if (normalized.includes("rock") || normalized.includes("falling")) {
    terms.add("ground");
    terms.add("loose");
  }

  const levelMatch = normalized.match(/level\s+(\w+|\d+)/);
  if (levelMatch) {
    terms.add(`level ${levelMatch[1]}`);
  }

  return [...terms];
}

function getErrorProperty(error: unknown, key: string) {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  return (error as Record<string, unknown>)[key];
}

function getNestedErrorProperty(error: unknown, path: string[]) {
  let current: unknown = error;

  for (const key of path) {
    if (typeof current !== "object" || current === null) {
      return undefined;
    }

    current = (current as Record<string, unknown>)[key];
  }

  return current;
}

function getRequestUrl(input: string | URL | Request) {
  if (typeof input === "string") {
    return input;
  }

  if (input instanceof URL) {
    return input.toString();
  }

  return input.url;
}

function classifyHazard(normalized: string) {
  if (matchesAny(normalized, ["roof", "collapse", "rockfall", "rock fall", "loose rock"])) {
    return {
      severity: 5,
      hazard_type: "Rockfall",
      regulation_ref: "Ontario Reg 854 s.100",
      recommendation:
        "Evacuate and barricade the affected heading immediately. Notify ground control and do not re-enter until the area is scaled, inspected, and cleared by supervision.",
    };
  }

  if (matchesAny(normalized, ["gas", "smell", "ventilation"])) {
    return {
      severity: 5,
      hazard_type: "Gas or Ventilation",
      regulation_ref: "Ontario Reg 854 s.176",
      recommendation:
        "Withdraw workers from the affected area, notify the supervisor and ventilation team, test air quality, and do not re-enter until ventilation and gas readings are confirmed safe.",
    };
  }

  if (matchesAny(normalized, ["electrical", "water", "flood"])) {
    return {
      severity: 5,
      hazard_type: "Electrical or Water",
      regulation_ref: "Ontario Reg 854 s.182",
      recommendation:
        "Isolate the area, keep workers clear of energized equipment and standing water, and dispatch qualified electrical and dewatering personnel before work resumes.",
    };
  }

  if (matchesAny(normalized, ["fire"])) {
    return {
      severity: 5,
      hazard_type: "Fire",
      regulation_ref: "Ontario Reg 854 s.240",
      recommendation:
        "Activate emergency response, evacuate the area, isolate fuel or ignition sources if safe, and verify suppression readiness before re-entry.",
    };
  }

  return {
    severity: 3,
    hazard_type: "General Hazard",
    regulation_ref: "Ontario Reg 854 s.45",
    recommendation:
      "Stop nearby work, isolate the area, notify the shift supervisor, and verify controls before crews re-enter.",
  };
}

function matchesAny(value: string, terms: string[]) {
  return terms.some((term) => value.includes(term));
}

function extractLocation(text: string) {
  const locationPatterns = [
    /\b(?:at|near|in|by)\s+([A-Z][\w\s-]*(?:Level|Drift|Shaft|Ramp|Bay|Station|Raise|Crusher|Surface)[\w\s-]*)/i,
    /\b(Level\s+\d+\s+[A-Z][\w\s-]*)/i,
    /\b(Level\s+(?:one|two|three|four|five))\b/i,
    /\b([A-Z][\w\s-]*(?:Drift|Shaft|Ramp|Bay|Station|Raise|Crusher|Surface)[\w\s-]*)/i,
  ];

  for (const pattern of locationPatterns) {
    const match = text.match(pattern);
    const location = match?.[1]?.trim().replace(/[,.!?;:]$/, "");
    if (location) {
      return toTitleCase(location);
    }
  }

  return "Unknown";
}

function toTitleCase(value: string) {
  return value
    .split(/\s+/)
    .map((word) =>
      /^\d+$/.test(word)
        ? word
        : `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`,
    )
    .join(" ");
}

function parseAnalysis(content: string, text: string) {
  try {
    const jsonStart = content.indexOf("{");
    const jsonEnd = content.lastIndexOf("}");
    const parsed = JSON.parse(content.slice(jsonStart, jsonEnd + 1)) as {
      severity?: number;
      recommendation?: string;
      regulation_ref?: string;
      hazard_type?: string;
      location?: string;
    };

    const reportedLocation = extractLocation(text);

    return {
      severity: clampSeverity(Number(parsed.severity)),
      recommendation:
        parsed.recommendation ||
        "Isolate the hazard and notify the supervisor for immediate assessment.",
      regulation_ref: parsed.regulation_ref || "Ontario Reg 854 s.45",
      hazard_type: parsed.hazard_type || "General Hazard",
      location:
        reportedLocation !== "Unknown" ? reportedLocation : parsed.location || "Unknown",
    };
  } catch {
    return {
      severity: 3,
      recommendation:
        "Isolate the hazard and notify the supervisor for immediate assessment.",
      regulation_ref: "Ontario Reg 854 s.45",
      hazard_type: "General Hazard",
      location: "Unknown",
    };
  }
}

function clampSeverity(severity: number) {
  if (!Number.isFinite(severity)) {
    return 3;
  }

  return Math.min(5, Math.max(1, Math.round(severity)));
}

function serializeError(error: unknown) {
  if (!(error instanceof Error)) {
    return error;
  }

  return {
    name: error.name,
    message: error.message,
    stack: error.stack,
    ...Object.fromEntries(
      Object.entries(error as unknown as Record<string, unknown>),
    ),
  };
}
