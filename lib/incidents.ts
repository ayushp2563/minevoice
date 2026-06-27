import type { ResultSetHeader, RowDataPacket } from "mysql2";

import db from "@/lib/db";
import { ensureDatabase } from "@/lib/db-init";
import type { Incident, IncidentInput } from "@/lib/types";

export const mockIncidents: Incident[] = [
  {
    id: 1,
    worker_id: "worker-104",
    location: "North Drift A",
    description: "Loose rock observed above the bolter station after blasting.",
    severity: 4,
    ai_recommendation:
      "Barricade the area, notify ground control, and inspect before re-entry.",
    status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: 2,
    worker_id: "worker-219",
    location: "Shaft 2 Pump Bay",
    description: "Standing water near an electrical junction box.",
    severity: 5,
    ai_recommendation:
      "Cut power if safe, isolate the area, and dispatch electrical and dewatering teams.",
    status: "in_progress",
    created_at: new Date().toISOString(),
  },
  {
    id: 3,
    worker_id: "worker-087",
    location: "Crusher Transfer Point",
    description: "Dust collector appears offline and visibility is reduced.",
    severity: 3,
    ai_recommendation:
      "Pause work, restore ventilation and dust suppression, then verify air quality.",
    status: "open",
    created_at: new Date().toISOString(),
  },
];

type IncidentRow = Omit<Incident, "created_at"> & {
  created_at: string | Date;
} & RowDataPacket;

export async function listIncidents() {
  await ensureDatabase();

  const [rows] = await db.query<IncidentRow[]>(
    "SELECT * FROM incidents ORDER BY created_at DESC",
  );

  return rows.map(normalizeIncident);
}

export async function getDashboardIncidents() {
  try {
    const incidents = await listIncidents();
    return incidents.length > 0 ? incidents : mockIncidents;
  } catch {
    return mockIncidents;
  }
}

export async function createIncident(input: IncidentInput) {
  await ensureDatabase();

  const status = input.status ?? "open";
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO incidents
      (worker_id, location, description, severity, ai_recommendation, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      input.worker_id,
      input.location,
      input.description,
      input.severity,
      input.ai_recommendation,
      status,
    ],
  );

  const [rows] = await db.query<IncidentRow[]>(
    "SELECT * FROM incidents WHERE id = ?",
    [result.insertId],
  );

  return normalizeIncident(rows[0]);
}

export function summarizeIncidents(incidents: Incident[]) {
  const today = new Date().toDateString();
  const incidentsToday = incidents.filter(
    (incident) => new Date(incident.created_at).toDateString() === today,
  ).length;

  const openHazards = incidents.filter(
    (incident) => incident.status !== "resolved",
  ).length;

  return {
    incidentsToday,
    openHazards,
    averageResponseTime: "18 min",
  };
}

function normalizeIncident(row: IncidentRow): Incident {
  return {
    id: row.id,
    worker_id: row.worker_id,
    location: row.location,
    description: row.description,
    severity: row.severity,
    ai_recommendation: row.ai_recommendation,
    status: row.status,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}
