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
      <body className="min-h-full bg-slate-950 text-slate-100">
        <header className="border-b border-white/10 bg-slate-950/90 backdrop-blur">
          <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <Link href="/dashboard" className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400 font-black text-slate-950">
                MV
              </span>
              <span>
                <span className="block text-lg font-semibold">
                  {process.env.NEXT_PUBLIC_APP_NAME ?? "MineVoice"}
                </span>
                <span className="text-xs text-slate-400">
                  AI Safety Co-Pilot
                </span>
              </span>
            </Link>
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Link className="rounded-full px-4 py-2 hover:bg-white/10" href="/dashboard">
                Dashboard
              </Link>
              <Link className="rounded-full px-4 py-2 hover:bg-white/10" href="/report">
                Report
              </Link>
              <Link className="rounded-full px-4 py-2 hover:bg-white/10" href="/incidents">
                Incidents
              </Link>
              <Link
                className="animate-pulse rounded-full bg-red-600 px-4 py-2 font-black text-white hover:bg-red-500"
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
