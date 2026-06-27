import { getDashboardIncidents } from "@/lib/incidents";
import type { Incident } from "@/lib/types";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function IncidentsPage({ searchParams }: PageProps) {
  const params = (await searchParams) ?? {};
  const severity = single(params.severity);
  const location = single(params.location)?.toLowerCase() ?? "";
  const date = single(params.date) ?? "";
  const incidents = filterIncidents(await getDashboardIncidents(), {
    severity,
    location,
    date,
  });

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300 sm:text-sm sm:tracking-[0.3em]">
          TiDB Incident Search
        </p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">All Incidents</h1>
      </div>

      <form className="mb-6 grid gap-3 rounded-3xl border border-white/10 bg-white/[0.04] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <select
          name="severity"
          defaultValue={severity}
          className="rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-slate-100"
        >
          <option value="">All severities</option>
          {[1, 2, 3, 4, 5].map((level) => (
            <option key={level} value={level}>
              Severity {level}
            </option>
          ))}
        </select>
        <input
          name="location"
          defaultValue={location}
          placeholder="Filter by location"
          className="rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-slate-100 placeholder:text-slate-500"
        />
        <input
          name="date"
          defaultValue={date}
          type="date"
          className="rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-slate-100"
        />
        <button className="rounded-2xl bg-amber-400 px-4 py-3 font-semibold text-slate-950 hover:bg-amber-300">
          Apply Filters
        </button>
      </form>

      <div className="overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.04]">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-white/10 text-xs uppercase tracking-widest text-slate-400">
            <tr>
              <th className="px-5 py-4">Time</th>
              <th className="px-5 py-4">Location</th>
              <th className="px-5 py-4">Severity</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4">Description</th>
              <th className="px-5 py-4">Recommended Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {incidents.map((incident) => (
              <tr key={incident.id} className="align-top">
                <td className="px-5 py-4 text-slate-400">
                  {new Date(incident.created_at).toLocaleString()}
                </td>
                <td className="px-5 py-4 font-semibold">{incident.location}</td>
                <td className="px-5 py-4">
                  <span className="rounded-full bg-amber-400 px-3 py-1 font-bold text-slate-950">
                    {incident.severity}
                  </span>
                </td>
                <td className="px-5 py-4 capitalize text-slate-300">
                  {incident.status.replace("_", " ")}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {incident.description}
                </td>
                <td className="px-5 py-4 text-slate-300">
                  {incident.ai_recommendation}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

function filterIncidents(
  incidents: Incident[],
  filters: { severity?: string; location: string; date: string },
) {
  return incidents.filter((incident) => {
    const matchesSeverity =
      !filters.severity || incident.severity === Number(filters.severity);
    const matchesLocation =
      !filters.location ||
      incident.location.toLowerCase().includes(filters.location);
    const matchesDate =
      !filters.date || incident.created_at.startsWith(filters.date);

    return matchesSeverity && matchesLocation && matchesDate;
  });
}

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
