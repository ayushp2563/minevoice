import { useEffect } from 'react';
import { Link } from '@tanstack/react-router';
import { Activity, Brain, HardHat, Mic } from 'lucide-react';

const features = [
  { icon: <Mic className="h-5 w-5 text-red-300" />, label: 'Voice Reporting' },
  { icon: <Brain className="h-5 w-5 text-purple-300" />, label: 'AI Analysis' },
  { icon: <Activity className="h-5 w-5 text-emerald-300" />, label: 'Real-time Dashboard' },
];

export default function IndexRoute() {
  useEffect(() => {
    document.title = 'MineVoice | Home';
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#dc262633,transparent_35%),#020617] px-6 py-12 text-slate-100">
      <section className="mx-auto max-w-4xl text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[2rem] bg-red-600/15 text-red-300 shadow-2xl shadow-red-950/30">
          <HardHat className="h-11 w-11" />
        </div>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.35em] text-red-300">
          MineVoice
        </p>
        <h1 className="mt-4 text-5xl font-black tracking-tight md:text-7xl">
          Voice-powered AI safety for underground mining
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-slate-400">
          Capture hazards by voice, analyze risk instantly, and keep mine teams aligned from one live safety command view.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            to="/dashboard"
            className="rounded-full bg-red-600 px-7 py-4 font-black text-white shadow-lg shadow-red-950/30 hover:bg-red-500"
          >
            View Dashboard
          </Link>
          <Link
            to="/report"
            className="rounded-full border border-white/15 px-7 py-4 font-black text-white hover:bg-white/10"
          >
            Report Hazard
          </Link>
        </div>

        <div className="mt-12 grid gap-3 md:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.label}
              className="flex items-center justify-center gap-3 rounded-3xl border border-white/10 bg-gray-900/80 p-5"
            >
              {feature.icon}
              <span className="font-bold text-white">{feature.label}</span>
            </div>
          ))}
        </div>

        <section className="mt-12 rounded-[2rem] border border-white/10 bg-gray-900/80 p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-300">
            Inclusive Safety
          </p>
          <h2 className="mt-3 text-3xl font-black text-white">
            MineVoice works for every worker
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-400">
            MineVoice works for every worker — including deaf and hard-of-hearing
            miners through full visual emergency signaling
          </p>
          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {['👁️ Visual Alerts', '📳 Vibration', '🔴 Flashing Signals'].map((item) => (
              <div
                key={item}
                className="rounded-3xl border border-white/10 bg-slate-950 p-4 font-black text-white"
              >
                {item}
              </div>
            ))}
          </div>
        </section>

        <p className="mt-12 text-sm text-slate-500">
          Built for Northern Ontario miners. Powered by NVIDIA Nemotron + Valsea.
        </p>
      </section>
    </main>
  );
}
