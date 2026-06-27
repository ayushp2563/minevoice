"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type IncidentStatus = "open" | "in_progress" | "resolved";

type Incident = {
  id: number;
  worker_id: string;
  location: string;
  description: string;
  severity: number;
  ai_recommendation: string;
  status: IncidentStatus;
  created_at: string;
};

type IncidentsResponse = {
  incidents?: Incident[];
  error?: string;
};

const zones = [
  {
    name: "North Drift",
    level: 4,
    status: "High",
    className: "from-red-500/90 to-red-950/80",
  },
  {
    name: "Shaft 2",
    level: 5,
    status: "Critical",
    className: "from-red-600 to-orange-950/90",
  },
  {
    name: "Crusher",
    level: 3,
    status: "Elevated",
    className: "from-yellow-400/90 to-yellow-950/80",
  },
  {
    name: "West Ramp",
    level: 2,
    status: "Guarded",
    className: "from-emerald-400/80 to-emerald-950/80",
  },
  {
    name: "Refuge",
    level: 1,
    status: "Clear",
    className: "from-cyan-400/80 to-slate-950",
  },
  {
    name: "Vent Raise",
    level: 3,
    status: "Watch",
    className: "from-amber-400/90 to-amber-950/80",
  },
];

export default function DashboardPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadIncidents() {
      try {
        const response = await fetch("/api/incidents");
        const data = (await response.json()) as IncidentsResponse;

        if (!response.ok) {
          throw new Error(data.error ?? "Unable to load incidents");
        }

        if (isMounted) {
          setIncidents(data.incidents ?? []);
          setError("");
        }
      } catch (cause) {
        console.error(cause);
        if (isMounted) {
          setError("Could not load incidents. Retrying...");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadIncidents();

    return () => {
      isMounted = false;
    };
  }, []);

  const stats = useMemo(() => summarizeIncidents(incidents), [incidents]);
  const latest = incidents.slice(0, 10);
  const criticalIncidents = incidents.filter((incident) => incident.severity >= 5).length;

  return (
    <main className="min-h-[calc(100vh-73px)] bg-[radial-gradient(circle_at_top_right,#f9731624,transparent_32%),radial-gradient(circle_at_bottom_left,#22d3ee16,transparent_30%),#020617]">
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-8 grid gap-4 sm:flex sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300 sm:text-sm sm:tracking-[0.3em]">
              Mining Safety Command
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl md:text-5xl">
              Live Incident Dashboard
            </h1>
            <p className="mt-3 max-w-2xl text-slate-400">
              Monitor active hazards, mine zones, and frontline voice reports
              from one dark operations view.
            </p>
          </div>
          <Link
            href="/report"
            className="rounded-full bg-amber-400 px-5 py-3 text-center font-semibold text-slate-950 shadow-lg shadow-amber-950/30 hover:bg-amber-300"
          >
            New Voice Report
          </Link>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        {isLoading ? (
          <DashboardSkeleton />
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total Incidents"
                value={incidents.length}
                tone="cyan"
                helper="All reports in command view"
              />
              <StatCard
                label="Open Hazards"
                value={stats.openHazards}
                tone="amber"
                helper="Awaiting resolution"
              />
              <StatCard
                label="Critical"
                value={criticalIncidents}
                tone="red"
                helper="Severity 5 incidents"
              />
              <StatCard
                label="Resolved"
                value={stats.resolvedHazards}
                tone="emerald"
                helper="Closed safety reports"
              />
            </section>

            <section className="mt-6 grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
              <IncidentFeed incidents={latest} />
              <ZoneMap />
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6"
          >
            <div className="h-4 w-36 animate-pulse rounded bg-gray-800" />
            <div className="mt-5 h-12 w-20 animate-pulse rounded-xl bg-gray-800" />
            <div className="mt-4 h-4 w-44 animate-pulse rounded bg-gray-800" />
          </div>
        ))}
      </section>
      <section className="mt-6 grid gap-6 xl:grid-cols-[0.82fr_1.18fr]">
        <div className="rounded-[2rem] border border-white/10 bg-slate-950/80 p-5">
          <div className="h-7 w-44 animate-pulse rounded bg-gray-800" />
          <div className="mt-5 space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="rounded-3xl border border-white/10 bg-white/[0.04] p-4"
              >
                <div className="h-5 w-48 animate-pulse rounded bg-gray-800" />
                <div className="mt-3 h-4 w-full animate-pulse rounded bg-gray-800" />
                <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-gray-800" />
              </div>
            ))}
          </div>
        </div>
        <div className="min-h-[420px] rounded-[2rem] border border-white/10 bg-slate-950/70 p-5">
          <div className="h-full min-h-[360px] animate-pulse rounded-[1.5rem] bg-gray-800" />
        </div>
      </section>
    </>
  );
}

function IncidentFeed({ incidents }: { incidents: Incident[] }) {
  return (
    <section className="rounded-[1.5rem] border border-white/10 bg-slate-950/80 p-4 shadow-2xl shadow-black/30 backdrop-blur sm:rounded-[2rem] sm:p-5">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white sm:text-2xl">Incident Feed</h2>
          <p className="text-sm text-slate-400">Latest worker safety reports</p>
        </div>
        <Link href="/incidents" className="text-sm font-semibold text-amber-300">
          View all
        </Link>
      </div>

      <div className="space-y-3">
        {incidents.map((incident) => (
          <article
            key={incident.id}
            className="group rounded-3xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-amber-300/40 hover:bg-white/[0.07]"
          >
            <div className="grid gap-3 sm:flex sm:items-start sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-white">{incident.location}</p>
                  <span className={statusBadge(incident.status)}>
                    {incident.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-300">
                  {incident.description}
                </p>
              </div>
              <span className={`${severityBadge(incident.severity)} w-fit`}>
                S{incident.severity}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-500">
              <span>{incident.worker_id}</span>
              <time dateTime={incident.created_at}>
                {new Date(incident.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </div>
            {incident.severity >= 5 && (
              <Link
                href={`/emergency?hazard=${encodeURIComponent(inferHazardType(incident))}`}
                className="mt-4 block rounded-2xl bg-red-600 px-4 py-3 text-center text-sm font-black text-white shadow-lg shadow-red-950/30 hover:bg-red-500"
              >
                Broadcast Evacuation
              </Link>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function ZoneMap() {
  return (
    <section className="rounded-[1.5rem] border border-white/10 bg-slate-950/70 p-4 shadow-2xl shadow-black/30 backdrop-blur sm:rounded-[2rem] sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white sm:text-2xl">Zone Risk Map</h2>
          <p className="text-sm text-slate-400">
            Placeholder mine layout with colored severity zones
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-emerald-200">
            Low
          </span>
          <span className="rounded-full bg-yellow-400/20 px-3 py-1 text-yellow-200">
            Med
          </span>
          <span className="rounded-full bg-red-500/20 px-3 py-1 text-red-200">
            Critical
          </span>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-[linear-gradient(135deg,#0f172a_0%,#020617_55%,#111827_100%)] p-4">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:48px_48px]" />
        <div className="relative grid min-h-[420px] grid-cols-1 gap-3 sm:min-h-[520px] sm:grid-cols-6 sm:grid-rows-6">
          {zones.map((zone, index) => (
            <div
              key={zone.name}
              className={[
                "relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br p-4 shadow-lg",
                zone.className,
                zoneGridClass(index),
              ].join(" ")}
            >
              <div className="absolute inset-0 bg-slate-950/20" />
              <div className="relative flex h-full flex-col justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/70">
                    Zone {index + 1}
                  </p>
                  <h3 className="mt-2 text-lg font-black text-white sm:text-xl">
                    {zone.name}
                  </h3>
                </div>
                <div>
                  <p className="text-sm text-white/75">{zone.status}</p>
                  <p className="mt-1 text-2xl font-black text-white sm:text-3xl">
                    {zone.level}/5
                  </p>
                </div>
              </div>
            </div>
          ))}

          <div className="rounded-3xl border border-dashed border-cyan-300/30 bg-cyan-300/10 p-4 sm:col-span-6 sm:row-start-6">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-200">
              Main Haulage Tunnel
            </p>
            <div className="mt-3 h-3 rounded-full bg-gradient-to-r from-cyan-300 via-amber-300 to-red-500" />
          </div>
        </div>
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  tone,
  helper,
}: {
  label: string;
  value: number | string;
  tone: "cyan" | "amber" | "red" | "emerald";
  helper: string;
}) {
  const tones = {
    cyan: "border-cyan-300/20 bg-cyan-300/10 text-cyan-200 shadow-cyan-950/20",
    amber:
      "border-amber-300/20 bg-amber-300/10 text-amber-200 shadow-amber-950/20",
    red: "border-red-400/20 bg-red-500/10 text-red-200 shadow-red-950/20",
    emerald:
      "border-emerald-300/20 bg-emerald-300/10 text-emerald-200 shadow-emerald-950/20",
  };

  return (
    <div
      className={`rounded-[1.5rem] border p-5 shadow-xl backdrop-blur sm:rounded-[2rem] sm:p-6 ${tones[tone]}`}
    >
      <p className="text-sm font-semibold uppercase tracking-[0.22em] opacity-80">
        {label}
      </p>
      <p className="mt-4 text-4xl font-black text-white sm:text-5xl">{value}</p>
      <p className="mt-3 text-sm opacity-75">{helper}</p>
    </div>
  );
}

function zoneGridClass(index: number) {
  const classes = [
    "sm:col-span-3 sm:row-span-2",
    "sm:col-span-3 sm:row-span-3",
    "sm:col-span-2 sm:row-span-2",
    "sm:col-span-2 sm:row-span-2",
    "sm:col-span-2 sm:row-span-1",
    "sm:col-span-3 sm:row-span-1",
  ];

  return classes[index] ?? "col-span-2 row-span-2";
}

function statusBadge(status: Incident["status"]) {
  if (status === "resolved") {
    return "rounded-full bg-emerald-400/15 px-2 py-1 text-xs font-semibold capitalize text-emerald-200";
  }

  if (status === "in_progress") {
    return "rounded-full bg-cyan-400/15 px-2 py-1 text-xs font-semibold capitalize text-cyan-200";
  }

  return "rounded-full bg-amber-400/15 px-2 py-1 text-xs font-semibold capitalize text-amber-200";
}

function severityBadge(severity: number) {
  if (severity >= 5) {
    return "rounded-full bg-red-500 px-3 py-1 text-sm font-bold text-white shadow-lg shadow-red-950/30";
  }

  if (severity >= 3) {
    return "rounded-full bg-yellow-400 px-3 py-1 text-sm font-bold text-slate-950 shadow-lg shadow-yellow-950/20";
  }

  return "rounded-full bg-emerald-400 px-3 py-1 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-950/20";
}

function summarizeIncidents(incidents: Incident[]) {
  return {
    openHazards: incidents.filter((incident) => incident.status !== "resolved")
      .length,
    resolvedHazards: incidents.filter((incident) => incident.status === "resolved")
      .length,
  };
}

function inferHazardType(incident: Incident) {
  const text = `${incident.description} ${incident.ai_recommendation}`.toLowerCase();

  if (text.includes("gas") || text.includes("ventilation") || text.includes("smell")) {
    return "Gas Leak";
  }

  if (text.includes("rock") || text.includes("collapse") || text.includes("ground")) {
    return "Rockfall";
  }

  if (text.includes("fire")) {
    return "Fire";
  }

  if (text.includes("water") || text.includes("flood")) {
    return "Flooding";
  }

  if (text.includes("power") || text.includes("electrical")) {
    return "Power Outage";
  }

  if (text.includes("chemical")) {
    return "Chemical Spill";
  }

  return "Gas Leak";
}
