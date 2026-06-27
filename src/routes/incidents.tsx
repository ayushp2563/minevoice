import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';

type IncidentStatus = 'open' | 'in_progress' | 'resolved';
type StatusFilter = 'all' | IncidentStatus;
type SeverityFilter = 'all' | 'critical' | 'high' | 'medium' | 'low';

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

const statusFilters: Array<{ label: string; value: StatusFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Resolved', value: 'resolved' },
];

const severityFilters: Array<{ label: string; value: SeverityFilter }> = [
  { label: 'All', value: 'all' },
  { label: 'Critical (5)', value: 'critical' },
  { label: 'High (4)', value: 'high' },
  { label: 'Medium (3)', value: 'medium' },
  { label: 'Low (1-2)', value: 'low' },
];

export default function IncidentsRoute() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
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
    }
  }, []);

  useEffect(() => {
    document.title = 'MineVoice | All Incidents';
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadIncidents();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [loadIncidents]);

  const filteredIncidents = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return incidents.filter((incident) => {
      const matchesStatus = statusFilter === 'all' || incident.status === statusFilter;
      const matchesSeverity = matchesSeverityFilter(incident.severity, severityFilter);
      const matchesSearch =
        !normalizedSearch ||
        incident.location.toLowerCase().includes(normalizedSearch) ||
        incident.description.toLowerCase().includes(normalizedSearch);

      return matchesStatus && matchesSeverity && matchesSearch;
    });
  }, [incidents, search, severityFilter, statusFilter]);

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-8 text-slate-100">
      <section className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-red-300">
              Incident Records
            </p>
            <h1 className="mt-2 text-4xl font-black tracking-tight">
              All Incidents
            </h1>
          </div>
          <button
            type="button"
            onClick={() => exportCsv(filteredIncidents)}
            className="flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-500"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>

        <section className="mb-6 rounded-3xl border border-white/10 bg-gray-900 p-4">
          <div className="grid gap-4 xl:grid-cols-[auto_auto_1fr] xl:items-end">
            <FilterGroup label="Status">
              {statusFilters.map((filter) => (
                <FilterButton
                  key={filter.value}
                  active={statusFilter === filter.value}
                  onClick={() => setStatusFilter(filter.value)}
                >
                  {filter.label}
                </FilterButton>
              ))}
            </FilterGroup>

            <FilterGroup label="Severity">
              {severityFilters.map((filter) => (
                <FilterButton
                  key={filter.value}
                  active={severityFilter === filter.value}
                  onClick={() => setSeverityFilter(filter.value)}
                >
                  {filter.label}
                </FilterButton>
              ))}
            </FilterGroup>

            <label className="text-sm font-semibold text-slate-300">
              Search
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Filter by location or description"
                className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 font-normal text-slate-100 outline-none placeholder:text-slate-500 focus:border-red-300"
              />
            </label>
          </div>
        </section>

        {error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadIncidents()}
              className="rounded-full bg-red-600 px-4 py-2 text-xs font-black text-white hover:bg-red-500"
            >
              Retry
            </button>
          </div>
        )}

        <section className="overflow-hidden rounded-3xl border border-white/10 bg-gray-900">
          {filteredIncidents.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-950 text-xs uppercase tracking-[0.18em] text-slate-400">
                  <tr>
                    <th className="px-4 py-4">ID</th>
                    <th className="px-4 py-4">Worker</th>
                    <th className="px-4 py-4">Location</th>
                    <th className="px-4 py-4">Severity</th>
                    <th className="px-4 py-4">Description</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Recommendation</th>
                    <th className="px-4 py-4">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIncidents.map((incident, index) => (
                    <Row
                      key={incident.id}
                      incident={incident}
                      isExpanded={expandedId === incident.id}
                      rowClass={index % 2 === 0 ? 'bg-gray-900' : 'bg-gray-950'}
                      onClick={() =>
                        setExpandedId((current) => current === incident.id ? null : incident.id)
                      }
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-slate-400">
              <AlertTriangle className="h-10 w-10 text-red-300" />
              <p className="text-lg font-semibold text-slate-200">No incidents found</p>
              <p className="text-sm">Try changing the filters or search text.</p>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

function Row({
  incident,
  isExpanded,
  rowClass,
  onClick,
}: {
  incident: Incident;
  isExpanded: boolean;
  rowClass: string;
  onClick: () => void;
}) {
  return (
    <>
      <tr className={`${rowClass} cursor-pointer align-top hover:bg-slate-800`} onClick={onClick}>
        <td className="px-4 py-4 font-mono text-slate-400">#{incident.id}</td>
        <td className="px-4 py-4">{incident.worker_id}</td>
        <td className="px-4 py-4 font-semibold text-white">{incident.location}</td>
        <td className="px-4 py-4">
          <SeverityBadge severity={incident.severity} />
        </td>
        <td className="px-4 py-4 text-slate-300" title={incident.description}>
          {truncate(incident.description, 70)}
        </td>
        <td className="px-4 py-4">
          <span className={statusClass(incident.status)}>
            {incident.status.replace('_', ' ')}
          </span>
        </td>
        <td className="px-4 py-4 text-slate-300" title={incident.ai_recommendation}>
          {truncate(incident.ai_recommendation, 80)}
        </td>
        <td className="px-4 py-4 text-slate-400">
          {new Date(incident.created_at).toLocaleString()}
        </td>
      </tr>
      {isExpanded && (
        <tr className={rowClass}>
          <td colSpan={8} className="border-t border-white/10 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              Full Recommendation
            </p>
            <p className="mt-2 rounded-2xl bg-slate-950 p-4 leading-7 text-slate-200">
              {incident.ai_recommendation}
            </p>
          </td>
        </tr>
      )}
    </>
  );
}

function FilterGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-slate-300">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'rounded-full px-3 py-2 text-xs font-bold transition',
        active ? 'bg-red-600 text-white' : 'bg-slate-950 text-slate-400 hover:text-white',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

function SeverityBadge({ severity }: { severity: number }) {
  return (
    <span className={severityClass(severity)}>
      {severity}
    </span>
  );
}

function matchesSeverityFilter(severity: number, filter: SeverityFilter) {
  if (filter === 'critical') return severity === 5;
  if (filter === 'high') return severity === 4;
  if (filter === 'medium') return severity === 3;
  if (filter === 'low') return severity <= 2;
  return true;
}

function severityClass(severity: number) {
  if (severity >= 5) {
    return 'rounded-full bg-red-500 px-3 py-1 text-sm font-black text-white';
  }

  if (severity === 4) {
    return 'rounded-full bg-orange-400 px-3 py-1 text-sm font-black text-slate-950';
  }

  if (severity === 3) {
    return 'rounded-full bg-yellow-400 px-3 py-1 text-sm font-black text-slate-950';
  }

  return 'rounded-full bg-emerald-400 px-3 py-1 text-sm font-black text-slate-950';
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

function exportCsv(incidents: Incident[]) {
  const headers = [
    'ID',
    'Worker',
    'Location',
    'Severity',
    'Description',
    'Status',
    'Recommendation',
    'Time',
  ];
  const rows = incidents.map((incident) => [
    incident.id,
    incident.worker_id,
    incident.location,
    incident.severity,
    incident.description,
    incident.status,
    incident.ai_recommendation,
    incident.created_at,
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((value) => csvCell(String(value))).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `minevoice-incidents-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
