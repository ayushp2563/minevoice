"use client";

import { useRef, useState } from "react";

import type { AnalysisResult, Incident } from "@/lib/types";

type Step = "idle" | "recording" | "transcribing" | "analyzing" | "saving" | "saved";

export default function ReportPage() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [step, setStep] = useState<Step>("idle");
  const [workerId, setWorkerId] = useState("worker-demo");
  const [location, setLocation] = useState("North Drift A");
  const [transcription, setTranscription] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [savedIncident, setSavedIncident] = useState<Incident | null>(null);
  const [error, setError] = useState("");

  async function startRecording() {
    setError("");
    setTranscription("");
    setAnalysis(null);
    setSavedIncident(null);

    if (!navigator.mediaDevices || !window.MediaRecorder) {
      setError("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = createMediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mimeType = recorder.mimeType || "audio/webm";
        void transcribeAudio(new Blob(chunksRef.current, { type: mimeType }));
      };

      recorder.start();
      setStep("recording");
    } catch (cause) {
      setStep("idle");
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to access the microphone.",
      );
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  async function transcribeAudio(audio: Blob) {
    try {
      setStep("transcribing");
      const formData = new FormData();
      formData.append("audio", audio, `hazard-report.${extensionForMime(audio.type)}`);

      const transcribeResponse = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });
      const transcribeData = (await transcribeResponse.json()) as {
        text?: string;
        error?: string;
      };

      if (!transcribeResponse.ok) {
        throw new Error(transcribeData.error ?? "Transcription failed");
      }

      const text = transcribeData.text ?? "";
      setTranscription(text);
      setStep("idle");
    } catch (cause) {
      setStep("idle");
      setError(cause instanceof Error ? cause.message : "Unable to transcribe");
    }
  }

  async function analyzeText(text = transcription) {
    try {
      setError("");
      setStep("analyzing");

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = (await response.json()) as AnalysisResult & { error?: string };

      if (!response.ok) {
        throw new Error(data.error ?? "Analysis failed");
      }

      setAnalysis(data);
      setStep("idle");
    } catch (cause) {
      setStep("idle");
      setError(cause instanceof Error ? cause.message : "Unable to analyze");
    }
  }

  async function submitIncident() {
    if (!analysis || !transcription.trim()) {
      setError("Record or enter a hazard report before submitting.");
      return;
    }

    try {
      setError("");
      setStep("saving");

      const response = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worker_id: workerId,
          location,
          description: transcription,
          severity: analysis.severity,
          ai_recommendation: analysis.recommendation,
        }),
      });
      const data = (await response.json()) as {
        incident?: Incident;
        error?: string;
      };

      if (!response.ok || !data.incident) {
        throw new Error(data.error ?? "Save failed");
      }

      setSavedIncident(data.incident);
      setStep("saved");
    } catch (cause) {
      setStep("idle");
      setError(cause instanceof Error ? cause.message : "Unable to save");
    }
  }

  const isBusy = ["transcribing", "analyzing", "saving"].includes(step);

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-8">
      <section className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-5 sm:rounded-[2rem] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300 sm:text-sm sm:tracking-[0.3em]">
          Worker Voice Report
        </p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Report a Hazard</h1>
        <p className="mt-3 text-slate-300">
          Use the mic for a hands-free report, or type the transcription
          directly for demo fallback.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-slate-400">
            Worker ID
            <input
              value={workerId}
              onChange={(event) => setWorkerId(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-slate-100"
            />
          </label>
          <label className="text-sm text-slate-400">
            Location
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-slate-100"
            />
          </label>
        </div>

        <div className="mt-8 flex justify-center">
          {step === "recording" ? (
            <button
              onClick={stopRecording}
              className="flex h-36 w-36 items-center justify-center rounded-full bg-red-500 text-lg font-black text-white shadow-2xl shadow-red-950/40 sm:h-48 sm:w-48 sm:text-xl"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={startRecording}
              disabled={isBusy}
              className="flex h-36 w-36 items-center justify-center rounded-full bg-amber-400 text-lg font-black text-slate-950 shadow-2xl shadow-amber-950/40 disabled:cursor-not-allowed disabled:opacity-50 sm:h-48 sm:w-48 sm:text-xl"
            >
              Mic
            </button>
          )}
        </div>

        <p className="mt-5 text-center text-sm capitalize text-slate-400">
          Status: {step.replace("_", " ")}
        </p>
        <div className="mt-6 rounded-2xl border border-white/10 bg-slate-950 p-4 sm:p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
            Transcription
          </h2>
          <p className="mt-3 min-h-20 whitespace-pre-wrap text-base leading-7 text-slate-100 sm:text-lg sm:leading-8">
            {transcription || "Speak a hazard report, then stop recording to see text here."}
          </p>
          {process.env.NODE_ENV === "development" && (
            <button
              onClick={async () => {
                const res = await fetch("/api/transcribe", {
                  method: "POST",
                });
                const data = await res.json();
                console.log("Transcribe test:", data);
              }}
              className="mt-4 text-xs text-gray-500 underline"
            >
              Test transcribe fallback
            </button>
          )}
        </div>
        {error && (
          <p className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
            {error}
          </p>
        )}
      </section>

      <section className="space-y-6">
        <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-5 sm:rounded-[2rem] sm:p-6">
          <div className="mb-3 grid gap-3 sm:flex sm:items-center sm:justify-between">
            <h2 className="text-xl font-bold sm:text-2xl">Transcription Preview</h2>
            <button
              onClick={() => analyzeText()}
              disabled={isBusy || !transcription.trim()}
              className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold disabled:opacity-50 sm:w-auto"
            >
              Analyze Text
            </button>
          </div>
          <textarea
            value={transcription}
            onChange={(event) => setTranscription(event.target.value)}
            placeholder="Transcription will appear here..."
            rows={6}
            className="w-full rounded-2xl border border-white/10 bg-slate-950 p-4 text-slate-100 placeholder:text-slate-500"
          />
        </div>

        <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-5 sm:rounded-[2rem] sm:p-6">
          <h2 className="text-xl font-bold sm:text-2xl">AI Safety Assessment</h2>
          {analysis ? (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-amber-400 px-4 py-2 font-black text-slate-950">
                  Severity {analysis.severity}/5
                </span>
                <span className="text-sm text-slate-400">
                  {analysis.source === "mock"
                    ? "Local safety fallback"
                    : "Nemotron mining safety analysis"}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <InfoPill label="Hazard" value={analysis.hazard_type ?? "Unknown"} />
                <InfoPill label="Location" value={analysis.location ?? "Unknown"} />
                <InfoPill
                  label="Regulation"
                  value={analysis.regulation_ref ?? "Ontario Reg 854"}
                />
              </div>
              <p className="rounded-2xl bg-slate-950 p-4 text-slate-200">
                {analysis.recommendation}
              </p>
              <div>
                <h3 className="font-semibold">Similar Past Incidents</h3>
                <div className="mt-3 space-y-2">
                  {analysis.similar_incidents.length > 0 ? (
                    analysis.similar_incidents.map((incident) => (
                      <div
                        key={incident.id}
                        className="rounded-2xl border border-white/10 p-3 text-sm text-slate-300"
                      >
                        <span className="font-semibold text-white">
                          {incident.location}:
                        </span>{" "}
                        {incident.description}
                      </div>
                    ))
                  ) : (
                    <p className="rounded-2xl border border-white/10 p-3 text-sm text-slate-400">
                      No matched past incidents found.
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={submitIncident}
                disabled={step === "saving"}
                className="w-full rounded-2xl bg-emerald-400 px-5 py-4 font-black text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
              >
                Submit to TiDB
              </button>
            </div>
          ) : (
            <p className="mt-4 text-slate-400">
              Record or enter a report to generate severity, recommendation,
              and similar incident context.
            </p>
          )}
        </div>

        {savedIncident && (
          <div className="rounded-[1.5rem] border border-emerald-400/30 bg-emerald-400/10 p-5 text-emerald-100 sm:rounded-[2rem] sm:p-6">
            Saved incident #{savedIncident.id} for {savedIncident.location}.
          </div>
        )}
      </section>
    </main>
  );
}

function createMediaRecorder(stream: MediaStream) {
  for (const mimeType of getRecorderMimeTypes()) {
    try {
      return new MediaRecorder(stream, { mimeType });
    } catch {
      // Try the next format. Browser support varies across WebM, MP4, and WAV.
    }
  }

  return new MediaRecorder(stream);
}

function getRecorderMimeTypes() {
  return [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/wav",
  ].filter((type) => MediaRecorder.isTypeSupported(type));
}

function extensionForMime(mimeType: string) {
  if (mimeType.includes("wav")) {
    return "wav";
  }

  if (mimeType.includes("mp4")) {
    return "mp4";
  }

  return "webm";
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950 p-3">
      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
        {label}
      </p>
      <p className="mt-1 font-semibold text-white">{value}</p>
    </div>
  );
}
