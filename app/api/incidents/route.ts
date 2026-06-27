import { NextResponse } from "next/server";

import { createIncident, listIncidents, mockIncidents } from "@/lib/incidents";
import type { Incident, IncidentInput } from "@/lib/types";

const INCIDENT_REFRESH_TIMEOUT_MS = 1500;

let cachedIncidents: Incident[] = mockIncidents;
let refreshPromise: Promise<void> | null = null;

export async function GET() {
  void refreshIncidentsCache();

  return NextResponse.json({
    incidents: cachedIncidents,
    source: cachedIncidents === mockIncidents ? "mock" : "cache",
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<IncidentInput>;

    if (!body.location || !body.description || !body.ai_recommendation) {
      return NextResponse.json(
        { error: "location, description, and ai_recommendation are required" },
        { status: 400 },
      );
    }

    const severity = Number(body.severity);
    if (!Number.isInteger(severity) || severity < 1 || severity > 5) {
      return NextResponse.json(
        { error: "severity must be an integer from 1 to 5" },
        { status: 400 },
      );
    }

    const incident = await createIncident({
      worker_id: body.worker_id || "anonymous",
      location: body.location,
      description: body.description,
      severity,
      ai_recommendation: body.ai_recommendation,
      status: body.status,
    });

    return NextResponse.json({ incident }, { status: 201 });
  } catch (error) {
    console.error("Failed to save incident", error);
    return NextResponse.json(
      { error: "Unable to save incident to TiDB" },
      { status: 500 },
    );
  }
}

function refreshIncidentsCache() {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = withTimeout(listIncidents(), INCIDENT_REFRESH_TIMEOUT_MS)
    .then((incidents) => {
      cachedIncidents = incidents.length > 0 ? incidents : mockIncidents;
    })
    .catch((error) => {
      console.error("Failed to refresh incidents cache", error);
      cachedIncidents = cachedIncidents.length > 0 ? cachedIncidents : mockIncidents;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error("TiDB query timed out")), timeoutMs);
    }),
  ]);
}
