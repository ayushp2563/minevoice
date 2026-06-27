import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-[calc(100vh-73px)] bg-[radial-gradient(circle_at_top_left,#f59e0b22,transparent_35%),#020617] px-6 py-20">
      <section className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-amber-300">
            Cursor Hackathon Sudbury 2026
          </p>
          <h1 className="max-w-4xl text-5xl font-black tracking-tight text-white md:text-7xl">
            Report underground hazards by voice. Act before risk escalates.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
            MineVoice captures worker reports, analyzes severity with Nemotron,
            stores incidents in TiDB, and gives supervisors a live safety view.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/report"
              className="rounded-full bg-amber-400 px-6 py-3 font-semibold text-slate-950 hover:bg-amber-300"
            >
              Start Voice Report
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full border border-white/15 px-6 py-3 font-semibold text-white hover:bg-white/10"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
        <div className="rounded-[2rem] border border-white/10 bg-white/10 p-6 shadow-2xl shadow-amber-950/20">
          <div className="rounded-[1.5rem] bg-slate-950 p-6">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-sm text-slate-400">Live System</span>
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-sm text-emerald-300">
                Online
              </span>
            </div>
            {["Voice Capture", "AI Severity", "TiDB Storage"].map((item) => (
              <div
                key={item}
                className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              >
                <p className="font-semibold">{item}</p>
                <p className="text-sm text-slate-400">Ready for demo flow</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-7xl rounded-[2rem] border border-white/10 bg-white/[0.04] p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-300">
          Inclusive Safety
        </p>
        <h2 className="mt-3 text-3xl font-black text-white md:text-5xl">
          MineVoice works for every worker
        </h2>
        <p className="mt-4 max-w-4xl text-lg leading-8 text-slate-300">
          MineVoice works for every worker — including deaf and hard-of-hearing
          miners through full visual emergency signaling
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {["👁️ Visual Alerts", "📳 Vibration", "🔴 Flashing Signals"].map((item) => (
            <div
              key={item}
              className="rounded-3xl border border-white/10 bg-slate-950 p-5 text-xl font-black text-white"
            >
              {item}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
