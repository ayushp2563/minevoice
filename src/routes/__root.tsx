import { useEffect, useState } from 'react';
import { createRootRoute, Link, Outlet, useLocation } from '@tanstack/react-router';
import {
  Activity,
  CalendarClock,
  HardHat,
  List,
  Menu,
  Mic,
  X,
} from 'lucide-react';

type NavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
};

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: <Activity className="h-5 w-5" /> },
  { to: '/report', label: 'Report Hazard', icon: <Mic className="h-5 w-5" /> },
  { to: '/incidents', label: 'All Incidents', icon: <List className="h-5 w-5" /> },
];

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  const location = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const title = pageTitle(location.pathname);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-slate-100">
      <aside
        className={[
          'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-slate-950 transition-all duration-200',
          isMobileOpen ? 'w-60' : 'w-20 md:w-60',
        ].join(' ')}
      >
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-600/15 text-red-300">
              <HardHat className="h-6 w-6" />
            </span>
            <div className={isMobileOpen ? 'block' : 'hidden md:block'}>
              <p className="text-xl font-black text-red-400">MineVoice</p>
              <p className="text-xs font-medium text-gray-500">Safety Co-Pilot</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobileOpen((open) => !open)}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white md:hidden"
            aria-label={isMobileOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <div className="mx-4 border-t border-white/10" />

        <nav className="mt-4 flex-1 space-y-2 px-3">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeProps={{
                className: 'bg-red-600 text-white shadow-lg shadow-red-950/30',
              }}
              inactiveProps={{
                className: 'text-slate-400 hover:bg-white/10 hover:text-white',
              }}
              className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition"
              onClick={() => setIsMobileOpen(false)}
            >
              <span className="shrink-0">{item.icon}</span>
              <span className={isMobileOpen ? 'block' : 'hidden md:block'}>
                {item.label}
              </span>
            </Link>
          ))}
        </nav>

        <div className="space-y-3 p-4">
          <Link
            to="/emergency"
            className="flex animate-pulse items-center justify-center gap-2 rounded-2xl bg-red-600 px-3 py-3 text-sm font-black text-white shadow-lg shadow-red-950/40 hover:bg-red-500"
            onClick={() => setIsMobileOpen(false)}
          >
            <span>🚨</span>
            <span className={isMobileOpen ? 'block' : 'hidden md:block'}>
              Emergency
            </span>
          </Link>
          <p className={`text-xs text-gray-500 ${isMobileOpen ? 'block' : 'hidden md:block'}`}>
            Powered by Nemotron + Valsea
          </p>
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
            <span className={isMobileOpen ? 'block' : 'hidden md:block'}>
              System Online
            </span>
          </div>
        </div>
      </aside>

      <div className="min-h-screen pl-20 md:pl-60">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-gray-950/90 px-4 py-4 backdrop-blur sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-red-300">
                {title}
              </p>
              <h1 className="text-2xl font-black text-white">{title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-950 px-4 py-2 text-sm text-slate-300">
                <CalendarClock className="h-4 w-4 text-slate-500" />
                {now.toLocaleString()}
              </div>
              <Link
                to="/report"
                className="rounded-full bg-red-600 px-5 py-2.5 text-sm font-black text-white shadow-lg shadow-red-950/30 hover:bg-red-500"
              >
                Report Hazard
              </Link>
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-81px)] bg-gray-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function pageTitle(pathname: string) {
  if (pathname.startsWith('/emergency')) return 'Emergency Broadcast';
  if (pathname.startsWith('/report')) return 'Report Hazard';
  if (pathname.startsWith('/incidents')) return 'All Incidents';
  if (pathname.startsWith('/dashboard')) return 'Dashboard';
  return 'MineVoice';
}
