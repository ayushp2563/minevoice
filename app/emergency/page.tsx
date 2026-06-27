"use client";

import { Suspense } from "react";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

const zones = ["Level 1", "Level 2", "Level 3", "Level 4", "Level 5", "Surface", "Shaft"];
const hazards = ["Gas Leak", "Rockfall", "Fire", "Flooding", "Power Outage", "Chemical Spill"];

type BroadcastResponse = {
  plan: string;
  workers_count: number;
  workers?: BroadcastWorker[];
  deaf_workers: string[];
  zones: string[];
  exits: ExitRoute[];
  hazard_type: string;
  generated_at: string;
};

type WordRange = {
  word: string;
  start: number;
  end: number;
};

type BroadcastWorker = {
  id: string;
  name: string;
  level: string;
  zone: string;
  location: string;
  is_deaf: boolean;
};

type ExitRoute = {
  level: string;
  exit_name: string;
  direction: string;
  distance_meters: number;
  is_primary: boolean | number;
};

export default function EmergencyPage() {
  return (
    <Suspense fallback={<EmergencyFallback />}>
      <EmergencyContent />
    </Suspense>
  );
}

function EmergencyContent() {
  const searchParams = useSearchParams();
  const prefilledHazard = searchParams.get("hazard");
  const [selectedZones, setSelectedZones] = useState<string[]>(["Level 3", "Level 4"]);
  const [hazardType, setHazardType] = useState(
    hazards.includes(prefilledHazard ?? "") ? prefilledHazard ?? "Gas Leak" : "Gas Leak",
  );
  const [plan, setPlan] = useState("");
  const [broadcastZones, setBroadcastZones] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentCharIndex, setCurrentCharIndex] = useState(-1);
  const [error, setError] = useState("");
  const [workers, setWorkers] = useState<BroadcastWorker[]>([]);
  const [exits, setExits] = useState<ExitRoute[]>([]);
  const [deafWorkers, setDeafWorkers] = useState<string[]>([]);
  const [generatedAt, setGeneratedAt] = useState("");
  const [evacuatedWorkerIds, setEvacuatedWorkerIds] = useState<string[]>([]);

  const wordRanges = useMemo(() => getWordRanges(plan), [plan]);

  async function generateAndBroadcast() {
    if (selectedZones.length === 0) {
      setError("Select at least one zone to broadcast to.");
      return;
    }

    try {
      setError("");
      setIsGenerating(true);
      stopBroadcast();

      const response = await fetch("/api/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hazard_type: hazardType,
          zones: selectedZones,
        }),
      });
      const data = (await response.json()) as BroadcastResponse & { error?: string };

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to generate broadcast");
      }

      setPlan(data.plan);
      setBroadcastZones(data.zones);
      setWorkers(data.workers ?? []);
      setExits(data.exits ?? []);
      setDeafWorkers(data.deaf_workers ?? []);
      setGeneratedAt(data.generated_at);
      setEvacuatedWorkerIds([]);
      speakPlan(data.plan);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to broadcast");
    } finally {
      setIsGenerating(false);
    }
  }

  function speakPlan(nextPlan: string) {
    if (!("speechSynthesis" in window)) {
      setError("Speech synthesis is not supported in this browser.");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(nextPlan);
    utterance.rate = 0.85;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const voices = speechSynthesis.getVoices();
    const preferred = voices.find(
      (voice) =>
        voice.name.includes("Google UK English Male") ||
        voice.name.includes("Alex") ||
        voice.name.includes("Daniel"),
    );
    if (preferred) {
      utterance.voice = preferred;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setCurrentCharIndex(0);
    };
    utterance.onboundary = (event) => {
      setCurrentCharIndex(event.charIndex);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setCurrentCharIndex(-1);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setError("Broadcast audio failed. The plan is still visible on screen.");
    };

    speechSynthesis.speak(utterance);
  }

  function stopBroadcast() {
    if ("speechSynthesis" in window) {
      speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setCurrentCharIndex(-1);
  }

  function toggleZone(zone: string) {
    setSelectedZones((current) =>
      current.includes(zone)
        ? current.filter((item) => item !== zone)
        : [...current, zone],
    );
  }

  function testVisualAlert() {
    window.dispatchEvent(
      new CustomEvent("minevoice:visual-alert", {
        detail: {
          severity: 5,
          hazardType: "Gas Leak",
          location: "Level 3",
          exitRoute: "→ NORTH EXIT",
        },
      }),
    );
  }

  async function markWorkerEvacuated(workerId: string) {
    try {
      const response = await fetch("/api/workers/evacuate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ worker_id: workerId }),
      });

      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Unable to mark worker evacuated");
      }

      setEvacuatedWorkerIds((current) =>
        current.includes(workerId) ? current : [...current, workerId],
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to mark worker evacuated");
    }
  }

  const activeWordIndex = wordRanges.findIndex(
    (range) => currentCharIndex >= range.start && currentCharIndex <= range.end,
  );
  const planLines = plan.split("\n").filter((line) => line.trim().length > 0);

  return (
    <main className="min-h-[calc(100vh-73px)] bg-[radial-gradient(circle_at_top,#ef444433,transparent_35%),#020617] px-4 py-6 text-slate-100 sm:px-6 sm:py-8">
      <section className="mx-auto max-w-6xl">
        <div className="rounded-[1.5rem] border border-red-500/40 bg-red-600/15 p-5 shadow-2xl shadow-red-950/30 sm:rounded-[2rem] sm:p-6">
          <p className="text-xs font-black uppercase tracking-[0.22em] text-red-200 sm:text-sm sm:tracking-[0.35em]">
            EMERGENCY BROADCAST SYSTEM
          </p>
          <h1 className="mt-3 text-3xl font-black text-white sm:text-4xl md:text-6xl">
            Evacuation Broadcast
          </h1>
          <p className="mt-3 max-w-3xl text-red-100/80">
            AI-generated evacuation plan broadcast to all underground workers
          </p>
        </div>

        <section className="mt-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
          <div className="space-y-6">
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/80 p-5 sm:rounded-[2rem] sm:p-6">
              <h2 className="text-xl font-bold">Broadcast Zones</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {zones.map((zone) => (
                  <label
                    key={zone}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-semibold"
                  >
                    <input
                      type="checkbox"
                      checked={selectedZones.includes(zone)}
                      onChange={() => toggleZone(zone)}
                      className="h-4 w-4 accent-red-500"
                    />
                    {zone}
                  </label>
                ))}
              </div>
            </div>

            <label className="block rounded-[1.5rem] border border-white/10 bg-slate-950/80 p-5 sm:rounded-[2rem] sm:p-6">
              <span className="text-xl font-bold">Hazard Type</span>
              <select
                value={hazardType}
                onChange={(event) => setHazardType(event.target.value)}
                className="mt-4 w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-slate-100"
              >
                {hazards.map((hazard) => (
                  <option key={hazard} value={hazard}>
                    {hazard}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={generateAndBroadcast}
              disabled={isGenerating}
              className="w-full animate-pulse rounded-[1.5rem] bg-red-600 px-5 py-4 text-lg font-black text-white shadow-2xl shadow-red-950/40 hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60 sm:rounded-[2rem] sm:px-6 sm:py-5 sm:text-xl"
            >
              {isGenerating ? "Generating..." : "Generate & Broadcast"}
            </button>

            <button
              type="button"
              onClick={testVisualAlert}
              className="w-full rounded-[1.5rem] border border-red-400/40 bg-red-500/10 px-5 py-4 text-base font-black text-red-100 hover:bg-red-500/20 sm:rounded-[2rem] sm:px-6 sm:text-lg"
            >
              Test Visual Alert
            </button>

            {error && (
              <p className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">
                {error}
              </p>
            )}
          </div>

          <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/80 p-5 sm:rounded-[2rem] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold sm:text-2xl">Generated Evacuation Plan</h2>
                {broadcastZones.length > 0 && (
                  <p className="mt-1 text-sm text-red-200">
                    Broadcasting to: {broadcastZones.join(", ")}
                  </p>
                )}
              </div>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopBroadcast}
                  className="rounded-full bg-white px-4 py-2 text-sm font-black text-red-700 hover:bg-red-100"
                >
                  Stop Broadcast
                </button>
              )}
            </div>

            {isSpeaking && <Waveform />}

            {plan && (
              <div className="mt-5 rounded-3xl border border-red-400/40 bg-red-600 p-4 text-center text-xl font-black uppercase text-white sm:p-5 sm:text-2xl">
                ⚠️ {workers.length} WORKERS UNDERGROUND IN AFFECTED ZONES
              </div>
            )}

            {plan && (
              <div className="mt-5 rounded-3xl border border-white/10 bg-slate-950 p-5">
                <div className="grid gap-3 sm:flex sm:items-center sm:justify-between">
                  <h3 className="text-lg font-black text-white sm:text-xl">Workers Underground</h3>
                  <p className="rounded-full bg-emerald-400/15 px-4 py-2 text-sm font-black text-emerald-200">
                    SURFACE MUSTER POINT: {evacuatedWorkerIds.length} of {workers.length} confirmed
                  </p>
                </div>
                <div className="mt-4 space-y-3">
                  {workers.length > 0 ? (
                    workers.map((worker) => {
                      const isEvacuated = evacuatedWorkerIds.includes(worker.id);
                      return (
                        <div
                          key={worker.id}
                          className={[
                            "grid gap-3 rounded-2xl border p-4 sm:flex sm:items-center sm:justify-between",
                            isEvacuated
                              ? "border-emerald-400/40 bg-emerald-500/20"
                              : worker.is_deaf
                                ? "border-yellow-300/50 bg-yellow-400/20"
                                : "border-white/10 bg-white/[0.04]",
                          ].join(" ")}
                        >
                          <div>
                            <p className="text-base font-black text-white sm:text-lg">
                              {worker.is_deaf && "👁️ "}
                              {worker.name}
                            </p>
                            <p className="text-sm text-slate-300">
                              {worker.level} — {worker.zone}
                            </p>
                          </div>
                          {isEvacuated ? (
                            <span className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-slate-950">
                              ✅ Evacuated
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => markWorkerEvacuated(worker.id)}
                              className="w-full rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-slate-950 hover:bg-emerald-300 sm:w-auto"
                            >
                              ✓ Mark Worker Evacuated
                            </button>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm text-slate-400">
                      No worker roster rows returned from TiDB for these zones.
                    </p>
                  )}
                </div>
              </div>
            )}

            {deafWorkers.length > 0 && (
              <div className="mt-5 rounded-3xl border-2 border-yellow-300 bg-yellow-400/15 p-5 text-yellow-50">
                <p className="text-lg font-black sm:text-xl">
                  VISUAL ALERT ACTIVE FOR: {deafWorkers.join(", ")}
                </p>
                <p className="mt-2 text-base font-semibold sm:text-lg">
                  Buddy system activated — nearest worker assigned to assist
                </p>
              </div>
            )}

            {plan && (
              <div className="mt-5 overflow-x-auto rounded-3xl border border-white/10 bg-slate-950">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-white/10 text-xs uppercase tracking-[0.2em] text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Level</th>
                      <th className="px-4 py-3">Exit</th>
                      <th className="px-4 py-3">Direction</th>
                      <th className="px-4 py-3">Distance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {exits.length > 0 ? (
                      exits.map((exit, index) => (
                        <tr key={`${exit.level}-${exit.exit_name}-${index}`}>
                          <td className="px-4 py-3 font-bold text-white">{exit.level}</td>
                          <td className="px-4 py-3">
                            {exit.exit_name}
                            {!toBoolean(exit.is_primary) && (
                              <span className="ml-2 text-xs text-slate-500">
                                if primary route blocked
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">{exit.direction}</td>
                          <td className="px-4 py-3">{exit.distance_meters}m</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="px-4 py-4 text-slate-400">
                          No exit route rows returned from TiDB for these zones.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 min-h-64 rounded-3xl border border-white/10 bg-white p-4 text-lg leading-8 text-slate-950 sm:min-h-80 sm:p-5 sm:text-xl sm:leading-9">
              {plan ? (
                <div className="space-y-3">
                  {planLines.map((line, lineIndex) => (
                    <p key={`${line}-${lineIndex}`} className="font-semibold">
                      {line}
                    </p>
                  ))}
                  {activeWordIndex >= 0 && (
                    <p className="mt-4 rounded-2xl bg-red-600 p-3 text-sm font-black text-white">
                      Speaking: {wordRanges[activeWordIndex]?.word}
                    </p>
                  )}
                </div>
              ) : (
                <span className="text-slate-500">
                  Generate a broadcast to display the evacuation plan here.
                </span>
              )}
            </div>

            {generatedAt && (
              <p className="mt-4 text-center text-sm font-semibold text-slate-400">
                Plan generated at {new Date(generatedAt).toLocaleTimeString()} — Valid for this incident only
              </p>
            )}
          </div>
        </section>
      </section>
    </main>
  );
}

function EmergencyFallback() {
  return (
    <main className="min-h-[calc(100vh-73px)] bg-[radial-gradient(circle_at_top,#ef444433,transparent_35%),#020617] px-4 py-6 text-slate-100 sm:px-6 sm:py-8">
      <section className="mx-auto max-w-6xl">
        <div className="rounded-[1.5rem] border border-red-500/40 bg-red-600/15 p-5 sm:rounded-[2rem] sm:p-6">
          <div className="h-5 w-72 animate-pulse rounded bg-red-300/30" />
          <div className="mt-5 h-12 w-full max-w-96 animate-pulse rounded-xl bg-red-300/20" />
        </div>
      </section>
    </main>
  );
}

function Waveform() {
  return (
    <div className="mt-6 flex h-16 items-end gap-2 rounded-3xl border border-red-500/20 bg-red-500/10 px-5 py-4">
      {Array.from({ length: 18 }).map((_, index) => (
        <span
          key={index}
          className="w-2 animate-pulse rounded-full bg-red-300"
          style={{
            height: `${18 + ((index * 11) % 38)}px`,
            animationDelay: `${index * 70}ms`,
          }}
        />
      ))}
    </div>
  );
}

function getWordRanges(plan: string): WordRange[] {
  const matches = [...plan.matchAll(/\S+/g)];

  return matches.map((match) => ({
    word: match[0],
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}

function toBoolean(value: boolean | number) {
  return value === true || value === 1;
}
