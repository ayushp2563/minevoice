import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { AlertTriangle, CheckCircle, Loader2, Mic, MicOff } from 'lucide-react';

type AppState = 'idle' | 'recording' | 'transcribing' | 'analyzing' | 'done' | 'error';

interface AnalysisResult {
  severity: number;
  hazard_type?: string;
  recommendation: string;
  regulation_ref?: string;
  location?: string;
}

interface TranscribeResponse {
  text?: string;
  error?: string;
}

interface AnalyzeResponse extends AnalysisResult {
  error?: string;
}

interface Toast {
  id: number;
  message: string;
}

const fallbackAnalysis: AnalysisResult = {
  severity: 3,
  hazard_type: 'General Hazard',
  recommendation:
    'Stop work in the affected area, notify the supervisor, and verify controls before resuming operations.',
  regulation_ref: 'Ontario Reg 854 general safety requirements',
  location: 'Unknown',
};

const stateLabels: Record<AppState, string> = {
  idle: 'Tap to start recording',
  recording: 'Recording... tap to stop',
  transcribing: 'Transcribing audio...',
  analyzing: 'Analyzing with AI...',
  done: 'Report submitted',
  error: 'Something went wrong',
};

export default function ReportRoute() {
  const navigate = useNavigate();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const [appState, setAppState] = useState<AppState>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [transcription, setTranscription] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [workerId, setWorkerId] = useState('');
  const [message, setMessage] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    document.title = 'MineVoice | Report Hazard';

    return () => {
      stopTimer();
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function startTimer() {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((seconds) => seconds + 1);
    }, 1000);
  }

  function stopTimer() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  async function handleMicClick() {
    if (appState === 'recording') {
      recorderRef.current?.stop();
      return;
    }

    if (appState !== 'idle' && appState !== 'error') {
      return;
    }

    await startRecording();
  }

  async function startRecording() {
    setMessage('');
    setTranscription('');
    setAnalysis(null);
    setElapsedSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = createRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stream.getTracks().forEach((track) => track.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const audio = new Blob(chunksRef.current, { type: mimeType });
        void transcribeAudio(audio);
      };

      recorder.start();
      startTimer();
      setAppState('recording');
      showToast('Recording started 🎙️');
    } catch (error) {
      setAppState('error');
      setMessage(error instanceof Error ? error.message : 'Microphone access failed');
    }
  }

  async function transcribeAudio(audio: Blob) {
    try {
      setAppState('transcribing');
      const formData = new FormData();
      formData.append('audio', audio, `hazard-report.${extensionForMime(audio.type)}`);

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json() as TranscribeResponse;

      if (!response.ok || !data.text) {
        throw new Error(data.error || 'Transcription failed');
      }

      setTranscription(data.text);
      await analyzeTranscription(data.text);
    } catch (error) {
      setAppState('error');
      setMessage(error instanceof Error ? error.message : 'Unable to transcribe audio');
    }
  }

  async function analyzeTranscription(text: string) {
    try {
      setAppState('analyzing');
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcription: text }),
      });
      const data = await response.json() as AnalyzeResponse;

      if (!response.ok) {
        throw new Error(data.error || 'Analysis failed');
      }

      setAnalysis(data);
      setAppState('done');
      showToast('AI Analysis complete 🧠');
    } catch (error) {
      console.error(error);
      setAnalysis(fallbackAnalysis);
      setAppState('done');
      setMessage('AI analysis failed. Showing fallback safety guidance.');
    }
  }

  async function submitReport() {
    if (!analysis || !transcription) {
      setMessage('Record and analyze a hazard before submitting.');
      return;
    }

    try {
      const response = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          worker_id: workerId,
          location: analysis.location || 'Unknown',
          description: transcription,
          severity: analysis.severity,
          ai_recommendation: analysis.recommendation,
        }),
      });

      if (!response.ok) {
        throw new Error('Incident submission failed');
      }

      setMessage('Report submitted successfully. Redirecting to dashboard...');
      showToast('Incident reported successfully ✅');
      window.setTimeout(() => {
        void navigate({ to: '/dashboard' });
      }, 2000);
    } catch (error) {
      setAppState('error');
      setMessage(error instanceof Error ? error.message : 'Unable to submit report');
    }
  }

  function showToast(messageText: string) {
    const id = Date.now();
    setToasts((current) => [...current, { id, message: messageText }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 3000);
  }

  const label = appState === 'recording'
    ? `${stateLabels.recording} (${formatTimer(elapsedSeconds)})`
    : stateLabels[appState];

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
      <section className="mx-auto flex max-w-xl flex-col items-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-red-300">
          Voice Safety Report
        </p>
        <h1 className="mt-3 text-center text-5xl font-black tracking-tight">
          Report Hazard
        </h1>
        <p className="mt-3 text-center text-slate-400">
          Tap the mic and speak clearly
        </p>

        <button
          type="button"
          onClick={handleMicClick}
          disabled={appState === 'transcribing' || appState === 'analyzing'}
          className={[
            'mt-10 flex h-[120px] w-[120px] items-center justify-center rounded-full bg-red-600 text-white shadow-2xl shadow-red-950/50 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60',
            appState === 'recording' ? 'animate-pulse' : '',
          ].join(' ')}
          aria-label={appState === 'recording' ? 'Stop recording' : 'Start recording'}
        >
          {appState === 'recording' ? (
            <MicOff className="h-12 w-12" />
          ) : appState === 'transcribing' || appState === 'analyzing' ? (
            <Loader2 className="h-12 w-12 animate-spin" />
          ) : (
            <Mic className="h-12 w-12" />
          )}
        </button>

        <p className="mt-5 min-h-6 text-center text-sm font-medium text-slate-300">
          {label}
        </p>

        {message && (
          <div className="mt-5 flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-slate-900 p-4 text-sm text-slate-300">
            {appState === 'error' ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
            ) : (
              <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            )}
            <p>{message}</p>
          </div>
        )}

        {transcription && (
          <section className="mt-8 w-full rounded-3xl border border-white/10 bg-gray-900 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
              Transcription
            </h2>
            <p className="mt-3 whitespace-pre-wrap leading-7 text-slate-100">
              {transcription}
            </p>
          </section>
        )}

        {analysis && (
          <section className="mt-5 w-full rounded-3xl border border-white/10 bg-gray-900 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">AI Safety Analysis</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {analysis.hazard_type || 'Unknown hazard'}
                </p>
              </div>
              <span className={severityClass(analysis.severity)}>
                Severity {analysis.severity}/5
              </span>
            </div>
            <p className="mt-5 leading-7 text-slate-100">
              {analysis.recommendation}
            </p>
            <p className="mt-4 text-xs text-gray-400">
              {analysis.regulation_ref || 'Ontario Reg reference unavailable'}
            </p>
          </section>
        )}

        <label className="mt-6 w-full text-sm font-medium text-slate-300">
          Worker ID
          <input
            value={workerId}
            onChange={(event) => setWorkerId(event.target.value)}
            placeholder="Enter your worker ID e.g. W001"
            className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-slate-100 outline-none placeholder:text-slate-500 focus:border-red-300"
          />
        </label>

        {analysis && (
          <button
            type="button"
            onClick={submitReport}
            className="mt-5 w-full rounded-2xl bg-red-600 px-5 py-4 font-black text-white shadow-lg shadow-red-950/30 transition hover:bg-red-500"
          >
            Submit Report
          </button>
        )}
      </section>
      <ToastStack toasts={toasts} />
    </main>
  );
}

function ToastStack({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-2xl shadow-black/40"
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}

function createRecorder(stream: MediaStream) {
  for (const mimeType of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/wav']) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      return new MediaRecorder(stream, { mimeType });
    }
  }

  return new MediaRecorder(stream);
}

function extensionForMime(mimeType: string) {
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('mp4')) return 'mp4';
  return 'webm';
}

function formatTimer(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const seconds = (totalSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

function severityClass(severity: number) {
  if (severity >= 5) {
    return 'rounded-full bg-red-500 px-3 py-1 text-sm font-bold text-white';
  }

  if (severity >= 4) {
    return 'rounded-full bg-orange-400 px-3 py-1 text-sm font-bold text-slate-950';
  }

  if (severity >= 3) {
    return 'rounded-full bg-yellow-400 px-3 py-1 text-sm font-bold text-slate-950';
  }

  return 'rounded-full bg-emerald-400 px-3 py-1 text-sm font-bold text-slate-950';
}
