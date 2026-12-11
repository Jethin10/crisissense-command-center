import type { Channel, Extraction, Hazard, Language, OperatorEdit, Priority, ResourceType } from "./schema";

export type Engine = "gemini" | "rules";

export type FallbackReason = "not_configured" | "forced" | "circuit_open" | "rate_limited" | "api_error" | "invalid_output" | "timeout";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface SecurityAssessment {
  injectionSuspected: boolean;
  injectionSignals: string[];
  prankSuspected: boolean;
  prankSignals: string[];
  piiRedactions: number;
}

export type VerificationReasonCode =
  | "low_confidence"
  | "missing_location"
  | "prompt_injection"
  | "possible_prank"
  | "hallucination_stripped"
  | "unintelligible"
  | "engine_disagreement";

export interface VerificationReason {
  code: VerificationReasonCode;
  detail: string;
}

export type ReviewStatus = "pending" | "confirmed" | "edited" | "rejected";

export interface StageTrace {
  agent: AgentName;
  version: string;
  durationMs: number;
  note: string;
}

export type AgentName = "extractor" | "prioritizer" | "deduper" | "planner" | "auditor";

export interface PriorityAssessment {
  level: Priority;
  score: number;
  reasons: string[];
}

export interface AuditSummary {
  strippedFields: string[];
  invariantsChecked: number;
  violations: number;
}

/** One citizen message after the per-report agents (extractor, prioritizer, auditor). */
export interface TriagedReport {
  id: string;
  receivedAt: string;
  channel: Channel;
  /** PII-masked text. Raw text is never stored or returned. */
  maskedText: string;
  extraction: Extraction;
  engine: Engine;
  model: string | null;
  priority: PriorityAssessment;
  needsVerification: boolean;
  verificationReasons: VerificationReason[];
  security: SecurityAssessment;
  audit: AuditSummary;
  canonicalLocationId: string | null;
  coordinates: Coordinates | null;
  trace: StageTrace[];
}

/** A real-world incident: one or more reports merged by the deduper. */
export interface Incident {
  id: string;
  primaryReportId: string;
  reportIds: string[];
  mergeReason: string | null;
  priority: PriorityAssessment;
  hazard: Hazard;
  locationLabel: string | null;
  peopleCount: number | null;
  needs: ResourceType[];
}

export interface ResourceSuggestion {
  incidentId: string;
  rank: number;
  unitId: string;
  unitLabel: string;
  resource: ResourceType;
  quantity: number;
  rationale: string;
  /** Literal types make auto-dispatch unrepresentable. */
  status: "suggested";
  autoDispatch: false;
}

export interface UnmetNeed {
  incidentId: string;
  resource: ResourceType;
  reason: string;
}

export interface ResourcePlan {
  suggestions: ResourceSuggestion[];
  unmet: UnmetNeed[];
}

export interface TriageMeta {
  engine: Engine;
  model: string | null;
  fallbackReason: FallbackReason | null;
  promptVersions: Record<AgentName, string>;
  latencyMs: number;
  cacheHits: number;
}

export interface TriageResponse {
  reports: TriagedReport[];
  meta: TriageMeta;
}

export interface ReviewRecord {
  status: ReviewStatus;
  edit: OperatorEdit | null;
  updatedAt: string | null;
}

export interface AuditLogEntry {
  id: string;
  at: string;
  actor: "operator" | "system";
  action: "ingested" | "confirmed" | "edited" | "rejected" | "restored";
  reportId: string;
  detail: string;
}

export type { Channel, Extraction, Hazard, Language, OperatorEdit, Priority, ResourceType };
