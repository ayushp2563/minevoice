export type IncidentStatus = "open" | "in_progress" | "resolved";

export type Incident = {
  id: number;
  worker_id: string;
  location: string;
  description: string;
  severity: number;
  ai_recommendation: string;
  status: IncidentStatus;
  created_at: string;
};

export type IncidentInput = {
  worker_id: string;
  location: string;
  description: string;
  severity: number;
  ai_recommendation: string;
  status?: IncidentStatus;
};

export type SafetyProtocol = {
  id: number;
  hazard_type: string;
  protocol: string;
  regulation_ref: string;
};

export type AnalysisResult = {
  severity: number;
  recommendation: string;
  regulation_ref?: string;
  hazard_type?: string;
  location?: string;
  similar_incidents: Incident[];
  source?: "nemotron" | "mock";
};
