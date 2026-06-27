"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye } from "lucide-react";

type IncidentStatus = "open" | "in_progress" | "resolved";

type Incident = {
  id: number;
  location: string;
  description: string;
  severity: number;
  status: IncidentStatus;
};

type IncidentsResponse = {
  incidents?: Incident[];
};

type VisualAlert = {
  severity: number;
  hazardType: string;
  location: string;
  exitRoute: string;
};

type VisualAlertEvent = CustomEvent<Partial<VisualAlert>>;

const standbyAlert: VisualAlert = {
  severity: 2,
  hazardType: "Monitoring Active",
  location: "All Zones",
  exitRoute: "SURFACE",
};

export default function VisualAlertMode() {
  const [isActive, setIsActive] = useState(false);
  const [alert, setAlert] = useState<VisualAlert>(standbyAlert);
  const [flashOn, setFlashOn] = useState(true);
  const [now, setNow] = useState(() => new Date());

  const flashInterval = getFlashInterval(alert.severity);
  const background = getBackground(alert.severity, flashOn);
  const shouldFlash = alert.severity >= 3;

  const activateAlert = useCallback((nextAlert: Partial<VisualAlert> = {}) => {
    setAlert({
      severity: nextAlert.severity ?? standbyAlert.severity,
      hazardType: nextAlert.hazardType ?? standbyAlert.hazardType,
      location: nextAlert.location ?? standbyAlert.location,
      exitRoute: nextAlert.exitRoute ?? inferExitRoute(nextAlert.location ?? standbyAlert.location),
    });
    setIsActive(true);

    if ("vibrate" in navigator) {
      navigator.vibrate([500, 200, 500, 200, 500]);
    }
  }, []);

  const closeAlert = useCallback(() => {
    setIsActive(false);
    setAlert(standbyAlert);
    setFlashOn(true);
    if ("vibrate" in navigator) {
      navigator.vibrate(0);
    }
  }, []);

  const checkIncidents = useCallback(async () => {
    try {
      const response = await fetch("/api/incidents");
      const data = (await response.json()) as IncidentsResponse;
      const critical = data.incidents?.find(
        (incident) => incident.status === "open" && incident.severity === 5,
      );

      if (critical) {
        activateAlert({
          severity: 5,
          hazardType: inferHazardType(critical),
          location: critical.location || "Unknown Zone",
          exitRoute: inferExitRoute(critical.location),
        });
      }
    } catch (error) {
      console.error("Visual alert incident poll failed", error);
    }
  }, [activateAlert]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeAlert();
      }
    }

    function onVisualAlert(event: Event) {
      activateAlert((event as VisualAlertEvent).detail ?? {});
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("minevoice:visual-alert", onVisualAlert);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("minevoice:visual-alert", onVisualAlert);
    };
  }, [activateAlert, closeAlert]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void checkIncidents();
    }, 0);
    const interval = window.setInterval(() => {
      void checkIncidents();
    }, 5000);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [checkIncidents, isActive]);

  useEffect(() => {
    if (!isActive || !shouldFlash) {
      return;
    }

    const interval = window.setInterval(() => {
      setFlashOn((current) => !current);
    }, flashInterval);

    return () => window.clearInterval(interval);
  }, [flashInterval, isActive, shouldFlash]);

  const headline = useMemo(
    () => `${alert.location.toUpperCase()} - ${alert.hazardType.toUpperCase()}`,
    [alert.hazardType, alert.location],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => activateAlert()}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950 px-3 py-3 text-sm font-black text-white shadow-2xl shadow-black/40 hover:bg-slate-900 sm:bottom-5 sm:left-5 sm:px-4"
      >
        <Eye className="h-5 w-5 text-cyan-300" />
        <span className="hidden sm:inline">Visual Mode</span>
        <span className="sm:hidden">Visual</span>
      </button>

      {isActive && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-y-auto px-4 py-24 text-center text-white transition-colors duration-150 sm:px-6"
          style={{ backgroundColor: background }}
        >
          <button
            type="button"
            onClick={closeAlert}
            className="absolute right-4 top-4 rounded-full bg-black/70 px-3 py-2 text-xs font-black text-white sm:right-5 sm:top-5 sm:px-4 sm:text-sm"
          >
            ESC to exit visual mode
          </button>

          <div className="max-w-6xl">
            <p className="text-4xl font-black leading-tight sm:text-6xl md:text-8xl">
              ⚠️ EVACUATE NOW
            </p>
            <p className="mt-6 break-words text-3xl font-black leading-tight sm:mt-8 sm:text-5xl md:text-7xl">
              {headline}
            </p>
            <p className="mt-6 animate-pulse break-words text-3xl font-black sm:mt-8 sm:text-5xl md:text-7xl">
              USE {alert.exitRoute}
            </p>
            <div className="mt-8 grid justify-center gap-4 text-2xl font-black sm:mt-10 sm:flex sm:flex-wrap sm:gap-8 sm:text-4xl md:text-6xl">
              <span>→ NORTH EXIT</span>
              <span>↑ SURFACE</span>
              <span>← SHAFT ACCESS</span>
            </div>
          </div>

          <time className="absolute bottom-6 text-4xl font-black tabular-nums sm:bottom-8 sm:text-6xl md:text-8xl">
            {now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </time>
        </div>
      )}
    </>
  );
}

function getFlashInterval(severity: number) {
  if (severity >= 5) {
    return 500;
  }

  if (severity === 4) {
    return 700;
  }

  if (severity === 3) {
    return 1000;
  }

  return 0;
}

function getBackground(severity: number, flashOn: boolean) {
  if (severity >= 5) {
    return flashOn ? "#dc2626" : "#000000";
  }

  if (severity === 4) {
    return flashOn ? "#ea580c" : "#000000";
  }

  if (severity === 3) {
    return flashOn ? "#ca8a04" : "#000000";
  }

  return "#15803d";
}

function inferHazardType(incident: Incident) {
  const text = `${incident.location} ${incident.description}`.toLowerCase();

  if (text.includes("gas") || text.includes("smell") || text.includes("ventilation")) {
    return "Gas Leak";
  }

  if (text.includes("rock") || text.includes("collapse") || text.includes("roof")) {
    return "Rockfall";
  }

  if (text.includes("fire")) {
    return "Fire";
  }

  if (text.includes("flood") || text.includes("water")) {
    return "Flooding";
  }

  if (text.includes("power") || text.includes("electrical")) {
    return "Power Outage";
  }

  return "Critical Hazard";
}

function inferExitRoute(location: string) {
  const normalized = location.toLowerCase();

  if (normalized.includes("shaft")) {
    return "← SHAFT ACCESS";
  }

  if (normalized.includes("surface")) {
    return "↑ SURFACE";
  }

  return "→ NORTH EXIT";
}
