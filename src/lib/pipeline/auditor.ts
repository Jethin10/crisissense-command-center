import type { Extraction } from "@/lib/domain/schema";
import type { Engine, Incident, ResourcePlan, SecurityAssessment, TriagedReport, VerificationReason } from "@/lib/domain/types";
import { getGazetteerEntry } from "@/lib/knowledge/gazetteer";
import { groundExtraction } from "./grounding";
import { PRIORITY_RANK } from "./prioritizer";

export const AUDITOR_VERSION = "auditor@2.0.0";
export const VERIFICATION_CONFIDENCE_THRESHOLD = 0.6;

interface ReportAuditInput {
  extraction: Extraction;
  rulesExtraction: Extraction;
  text: string;
  engine: Engine;
  security: SecurityAssessment;
  strippedByExtractor: readonly string[];
  gazetteerId: string | null;
}

export interface ReportAuditResult {
  extraction: Extraction;
  needsVerification: boolean;
  verificationReasons: VerificationReason[];
  strippedFields: string[];
  invariantsChecked: number;
  violations: number;
  coordinates: { lat: number; lng: number } | null;
  gazetteerId: string | null;
}

const PER_REPORT_INVARIANTS = 7;

function isUnintelligible(extraction: Extraction, text: string): boolean {
  const words = text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  const noSignal = extraction.hazard === "unknown" && extraction.resourcesNeeded.length === 0 && extraction.lifeThreatEvidence.length === 0;
  return words < 3 || (noSignal && extraction.location === null);
}

/**
 * Auditor agent (per report). Independent second line of defence after the extractor:
 * re-checks grounding, decides the human-verification gate and only then allows map coordinates.
 */
export function auditReport(input: ReportAuditInput): ReportAuditResult {
  const regrounded = groundExtraction(input.extraction, input.text);
  const strippedFields = [...new Set([...input.strippedByExtractor, ...regrounded.stripped])];
  const extraction = regrounded.extraction;
  const reasons: VerificationReason[] = [];

  if (input.security.injectionSuspected) {
    reasons.push({ code: "prompt_injection", detail: `Embedded instructions detected (${input.security.injectionSignals.join(", ")})` });
  }
  if (input.security.prankSuspected || extraction.possiblePrank) {
    reasons.push({
      code: "possible_prank",
      detail: `Prank-like content${input.security.prankSignals.length ? ` (${input.security.prankSignals.join(", ")})` : ""}`,
    });
  }
  if (strippedFields.length > 0) {
    reasons.push({ code: "hallucination_stripped", detail: `Unsupported fields removed: ${strippedFields.join(", ")}` });
  }
  if (extraction.location === null) {
    reasons.push({ code: "missing_location", detail: "No location stated: call back before acting" });
  }
  if (extraction.confidence < VERIFICATION_CONFIDENCE_THRESHOLD) {
    reasons.push({
      code: "low_confidence",
      detail: `Confidence ${Math.round(extraction.confidence * 100)}% is below ${VERIFICATION_CONFIDENCE_THRESHOLD * 100}%`,
    });
  }
  if (isUnintelligible(extraction, input.text)) {
    reasons.push({ code: "unintelligible", detail: "Too little actionable content to triage" });
  }
  if (input.engine === "gemini" && Math.abs(PRIORITY_RANK[extraction.urgency] - PRIORITY_RANK[input.rulesExtraction.urgency]) >= 2) {
    reasons.push({ code: "engine_disagreement", detail: `Gemini said ${extraction.urgency}, rule engine said ${input.rulesExtraction.urgency}` });
  }

  // Coordinates only ever come from the gazetteer, and only for a grounded location.
  const gazetteerId = extraction.location ? input.gazetteerId : null;
  const entry = gazetteerId ? getGazetteerEntry(gazetteerId) : null;

  return {
    extraction,
    needsVerification: reasons.length > 0,
    verificationReasons: reasons,
    strippedFields,
    invariantsChecked: PER_REPORT_INVARIANTS,
    violations: regrounded.stripped.length,
    coordinates: entry ? entry.coordinates : null,
    gazetteerId: entry ? entry.id : null,
  };
}

export interface QueueAuditResult {
  invariantsChecked: number;
  violations: string[];
}

/**
 * Auditor agent (queue level): merges, plans and map data must satisfy safety invariants.
 * Violations are reported loudly; the UI shows them and tests assert there are none.
 */
export function auditQueue(
  incidents: readonly Incident[],
  plan: ResourcePlan,
  reports: ReadonlyMap<string, TriagedReport>,
  rejected: ReadonlySet<string>,
): QueueAuditResult {
  const violations: string[] = [];
  let checks = 0;
  for (const incident of incidents) {
    checks += 1;
    if (incident.reportIds.length > 1) {
      const unlocated = incident.reportIds.filter((id) => !reports.get(id)?.extraction.location);
      if (unlocated.length > 0) violations.push(`Incident ${incident.id} merged reports without location evidence`);
    }
    if (incident.reportIds.some((id) => rejected.has(id))) violations.push(`Incident ${incident.id} contains a rejected report`);
  }
  const incidentIds = new Set(incidents.map((incident) => incident.id));
  for (const suggestion of plan.suggestions) {
    checks += 1;
    if (suggestion.autoDispatch !== false || suggestion.status !== "suggested") violations.push(`Suggestion ${suggestion.unitId} is not suggestion-only`);
    if (!incidentIds.has(suggestion.incidentId)) violations.push(`Suggestion ${suggestion.unitId} targets an unknown incident`);
  }
  for (const report of reports.values()) {
    checks += 1;
    if (report.coordinates && !report.canonicalLocationId) violations.push(`Report ${report.id} has coordinates without a gazetteer match`);
  }
  return { invariantsChecked: checks, violations };
}
