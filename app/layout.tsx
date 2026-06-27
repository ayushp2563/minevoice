import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import VisualAlertMode from "@/components/VisualAlertMode";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MineVoice",
  description: "AI Safety Co-Pilot for Underground Mining",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full overflow-x-hidden bg-slate-950 text-slate-100">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/90 backdrop-blur">
          <nav className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 md:flex-row md:items-center md:justify-between md:py-4">
            <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 font-black text-slate-950">
                MV
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base font-semibold sm:text-lg">
                  {process.env.NEXT_PUBLIC_APP_NAME ?? "MineVoice"}
                </span>
                <span className="text-xs text-slate-400">
                  AI Safety Co-Pilot
                </span>
              </span>
            </Link>
            <div className="-mx-1 flex snap-x items-center gap-2 overflow-x-auto px-1 pb-1 text-sm text-slate-300 md:mx-0 md:overflow-visible md:pb-0">
              <Link className="shrink-0 snap-start rounded-full px-4 py-2 hover:bg-white/10" href="/dashboard">
                Dashboard
              </Link>
              <Link className="shrink-0 snap-start rounded-full px-4 py-2 hover:bg-white/10" href="/report">
                Report
              </Link>
              <Link className="shrink-0 snap-start rounded-full px-4 py-2 hover:bg-white/10" href="/incidents">
                Incidents
              </Link>
              <Link
                className="shrink-0 snap-start animate-pulse rounded-full bg-red-600 px-4 py-2 font-black text-white hover:bg-red-500"
                href="/emergency"
              >
                🚨 Emergency
              </Link>
            </div>
          </nav>
        </header>
        {children}
        <VisualAlertMode />
      </body>
    </html>
  );
}
