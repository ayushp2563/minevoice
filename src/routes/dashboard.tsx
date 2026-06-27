import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  Clock,
  HardHat,
  Zap,
} from 'lucide-react';

type IncidentStatus = 'open' | 'in_progress' | 'resolved';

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

interface IncidentsResponse {
  incidents?: Incident[];
  error?: string;
}

type ZoneName = 'Level 1' | 'Level 2' | 'Level 3' | 'Level 4' | 'Level 5' | 'Surface' | 'Shaft';

const zones: ZoneName[] = ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5', 'Surface', 'Shaft'];

export default function DashboardRoute() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncidents = useCallback(async () => {
    try {
      const response = await fetch('/api/incidents');
      const data = await response.json() as IncidentsResponse;

      if (!response.ok) {
        throw new Error(data.error || 'Unable to load incidents');
      }

      setIncidents(data.incidents || []);
      setError('');
    } catch (cause) {
      console.error(cause);
      setError('Could not load incidents. Retrying...');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'MineVoice | Dashboard';
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadIncidents();
    }, 0);
    const interval = window.setInterval(() => {
      void loadIncidents();
    }, 15_000);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [loadIncidents]);

  const stats = useMemo(() => summarizeIncidents(incidents), [incidents]);
  const recentIncidents = incidents.slice(0, 10);
  const zoneSeverity = useMemo(() => getZoneSeverity(incidents), [incidents]);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-8 text-slate-100">
      <section className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-red-300">
              Mine Safety Command
            </p>
            <h1 className="mt-2 text-4xl font-black tracking-tight">
              Dashboard
            </h1>
          </div>
          {isLoading && (
            <p className="flex items-center gap-2 text-sm text-slate-400">
              <Activity className="h-4 w-4 animate-pulse" />
              Loading incidents...
            </p>
          )}
        </div>

        {error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                void loadIncidents();
              }}
              className="rounded-full bg-red-600 px-4 py-2 text-xs font-black text-white hover:bg-red-500"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <DashboardSkeleton />
        ) : (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                icon={<Clock className="h-7 w-7 text-cyan-300" />}
                value={stats.today}
                label="Total Incidents Today"
              />
              <StatCard
                icon={<AlertTriangle className="h-7 w-7 text-red-300" />}
                value={stats.open}
                label="Open Hazards"
              />
              <StatCard
                icon={<Zap className="h-7 w-7 text-orange-300" />}
                value={stats.critical}
                label="Critical"
              />
              <StatCard
                icon={<CheckCircle className="h-7 w-7 text-emerald-300" />}
                value={stats.resolved}
                label="Resolved"
              />
            </section>

            <section className="mt-6 grid gap-6 lg:grid-cols-[3fr_2fr]">
              <section className="rounded-[2rem] border border-white/10 bg-gray-900 p-5">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold">Recent Incidents</h2>
                    <p className="text-sm text-slate-400">Last 10 hazard reports</p>
                  </div>
                  <Link to="/incidents" className="text-sm font-semibold text-red-300 underline">
                    View All
                  </Link>
                </div>

                <div className="space-y-3">
                  {recentIncidents.map((incident) => (
                    <article
                      key={incident.id}
                      className="rounded-3xl border border-white/10 bg-slate-950/70 p-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityBadge severity={incident.severity} />
                            <h3 className="font-bold text-white">{incident.location}</h3>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-300">
                            {truncate(incident.description, 100)}
                          </p>
                        </div>
                        <span className={statusClass(incident.status)}>
                          {incident.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-4 text-xs text-slate-500">
                        {timeAgo(incident.created_at)}
                      </p>
                    </article>
                  ))}

                  {recentIncidents.length === 0 && (
                    <p className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-sm text-slate-400">
                      No incidents found.
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-[2rem] border border-white/10 bg-gray-900 p-5">
                <div className="mb-5 flex items-center gap-3">
                  <HardHat className="h-7 w-7 text-yellow-300" />
                  <div>
                    <h2 className="text-2xl font-bold">Mine Zone Map</h2>
                    <p className="text-sm text-slate-400">Highest severity by zone</p>
                  </div>
                </div>

                <MineMap zoneSeverity={zoneSeverity} />
                <Legend />
              </section>
            </section>
          </>
        )}

        <Link
          to="/report"
          className="mt-6 block w-full rounded-2xl bg-red-600 px-6 py-4 text-center text-lg font-black text-white shadow-lg shadow-red-950/30 hover:bg-red-500 lg:w-auto"
        >
          Quick Report
        </Link>
      </section>
    </main>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="rounded-3xl border border-white/10 bg-gray-900 p-5">
            <div className="h-8 w-8 animate-pulse rounded-full bg-gray-800" />
            <div className="mt-5 h-10 w-16 animate-pulse rounded-xl bg-gray-800" />
            <div className="mt-3 h-4 w-32 animate-pulse rounded bg-gray-800" />
          </div>
        ))}
      </section>
      <section className="mt-6 rounded-[2rem] border border-white/10 bg-gray-900 p-5">
        <div className="mb-5 h-7 w-48 animate-pulse rounded bg-gray-800" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded-3xl border border-white/10 bg-slate-950/70 p-4">
              <div className="h-5 w-40 animate-pulse rounded bg-gray-800" />
              <div className="mt-3 h-4 w-full animate-pulse rounded bg-gray-800" />
              <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-gray-800" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function StatCard({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-gray-900 p-5">
      <div className="mb-4">{icon}</div>
      <p className="text-4xl font-black text-white">{value}</p>
      <p className="mt-2 text-sm text-slate-400">{label}</p>
    </div>
  );
}

function MineMap({ zoneSeverity }: { zoneSeverity: Record<ZoneName, number> }) {
  return (
    <svg viewBox="0 0 520 390" className="h-auto w-full rounded-3xl bg-slate-950">
      <rect x="18" y="18" width="484" height="354" rx="24" fill="#020617" stroke="#334155" />
      <ZoneRect name="Surface" x={56} y={40} width={408} height={44} severity={zoneSeverity.Surface} />
      <ZoneRect name="Level 1" x={56} y={112} width={185} height={54} severity={zoneSeverity['Level 1']} />
      <ZoneRect name="Level 2" x={280} y={112} width={184} height={54} severity={zoneSeverity['Level 2']} />
      <ZoneRect name="Level 3" x={56} y={194} width={185} height={54} severity={zoneSeverity['Level 3']} />
      <ZoneRect name="Level 4" x={280} y={194} width={184} height={54} severity={zoneSeverity['Level 4']} />
      <ZoneRect name="Level 5" x={56} y={276} width={408} height={54} severity={zoneSeverity['Level 5']} />
      <rect x="245" y="84" width="30" height="246" rx="14" fill={zoneColor(zoneSeverity.Shaft)} stroke="#f8fafc" strokeOpacity="0.5" />
      <text x="260" y="212" fill="#f8fafc" fontSize="14" fontWeight="700" textAnchor="middle" transform="rotate(-90 260 212)">
        Shaft
      </text>
    </svg>
  );
}

function ZoneRect({
  name,
  x,
  y,
  width,
  height,
  severity,
}: {
  name: ZoneName;
  x: number;
  y: number;
  width: number;
  height: number;
  severity: number;
}) {
  return (
    <>
      <rect x={x} y={y} width={width} height={height} rx="14" fill={zoneColor(severity)} stroke="#f8fafc" strokeOpacity="0.18" />
      <text x={x + 18} y={y + 33} fill="#f8fafc" fontSize="16" fontWeight="700">
        {name}
      </text>
    </>
  );
}

function Legend() {
  const items = [
    ['No incidents', 0],
    ['Severity 1-2', 2],
    ['Severity 3', 3],
    ['Severity 4', 4],
    ['Severity 5', 5],
  ] as const;

  return (
    <div className="mt-5 grid grid-cols-2 gap-2 text-xs text-slate-300 sm:grid-cols-5 lg:grid-cols-2 xl:grid-cols-5">
      {items.map(([label, severity]) => (
        <div key={label} className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: zoneColor(severity) }} />
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

function SeverityBadge({ severity }: { severity: number }) {
  return (
    <span className="rounded-full px-3 py-1 text-xs font-black text-slate-950" style={{ backgroundColor: zoneColor(severity) }}>
      S{severity}
    </span>
  );
}

function summarizeIncidents(incidents: Incident[]) {
  const today = new Date().toDateString();

  return {
    today: incidents.filter((incident) => new Date(incident.created_at).toDateString() === today).length,
    open: incidents.filter((incident) => incident.status === 'open').length,
    critical: incidents.filter((incident) => incident.severity === 5).length,
    resolved: incidents.filter((incident) => incident.status === 'resolved').length,
  };
}

function getZoneSeverity(incidents: Incident[]) {
  const severityByZone = zones.reduce(
    (acc, zone) => ({ ...acc, [zone]: 0 }),
    {} as Record<ZoneName, number>,
  );

  for (const incident of incidents) {
    const zone = zoneForIncident(incident);
    severityByZone[zone] = Math.max(severityByZone[zone], incident.severity);
  }

  return severityByZone;
}

function zoneForIncident(incident: Incident): ZoneName {
  const text = `${incident.location} ${incident.description}`.toLowerCase();
  const levelMatch = text.match(/level\s*([1-5])/);

  if (levelMatch) {
    return `Level ${levelMatch[1]}` as ZoneName;
  }

  if (text.includes('surface')) return 'Surface';
  if (text.includes('shaft')) return 'Shaft';

  return 'Level 1';
}

function zoneColor(severity: number) {
  if (severity >= 5) return '#ef4444';
  if (severity === 4) return '#fb923c';
  if (severity === 3) return '#facc15';
  if (severity >= 1) return '#34d399';
  return '#475569';
}

function statusClass(status: IncidentStatus) {
  if (status === 'resolved') {
    return 'rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold capitalize text-emerald-200';
  }

  if (status === 'in_progress') {
    return 'rounded-full bg-yellow-400/15 px-3 py-1 text-xs font-bold capitalize text-yellow-200';
  }

  return 'rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold capitalize text-red-200';
}

function truncate(value: string, maxLength: number) {
  return value.length > maxLength ? `${value.slice(0, maxLength).trim()}...` : value;
}

export function timeAgo(dateStr: string): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (seconds < 60) return `${seconds || 1} sec ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}
