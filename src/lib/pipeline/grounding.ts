import type { Extraction } from "@/lib/domain/schema";
import { resolveLocation } from "@/lib/knowledge/gazetteer";
import { evidenceContainsNumber } from "@/lib/util/numbers";
import { containsVerbatim, tokenize } from "@/lib/util/text";

/** Confidence ceiling applied to any extraction that needed a field stripped. */
export const UNGROUNDED_CONFIDENCE_CAP = 0.5;

const GENERIC_LOCATION_WORDS = new Set([
  "village",
  "gaon",
  "gram",
  "para",
  "road",
  "near",
  "the",
  "area",
  "district",
  "block",
  "ward",
  "west",
  "bengal",
  "india",
  "town",
  "city",
]);

export interface GroundingResult {
  extraction: Extraction;
  /** Field paths that were removed because the source text does not support them. */
  stripped: string[];
}

function locationIsGrounded(value: string, evidence: string, source: string): boolean {
  if (!containsVerbatim(source, evidence)) return false;
  const sourceTokens = new Set(tokenize(source));
  const meaningful = tokenize(value).filter((token) => token.length >= 3 && !GENERIC_LOCATION_WORDS.has(token));
  if (meaningful.length > 0 && meaningful.every((token) => sourceTokens.has(token))) return true;
  if (meaningful.length === 0 && containsVerbatim(source, value)) return true;
  const fromValue = resolveLocation(value);
  const fromEvidence = resolveLocation(evidence);
  return fromValue !== null && fromEvidence !== null && fromValue.id === fromEvidence.id;
}

/**
 * Zero-hallucination gate. Every non-null claim must be backed by a verbatim quote from the source,
 * and numbers must literally appear in their quote. Anything unsupported becomes null/unknown.
 */
export function groundExtraction(extraction: Extraction, source: string): GroundingResult {
  const stripped: string[] = [];

  let location = extraction.location;
  if (location && !locationIsGrounded(location.value, location.evidence, source)) {
    location = null;
    stripped.push("location");
  }

  let peopleCount = extraction.peopleCount;
  if (peopleCount && (!containsVerbatim(source, peopleCount.evidence) || !evidenceContainsNumber(peopleCount.evidence, peopleCount.value))) {
    peopleCount = null;
    stripped.push("peopleCount");
  }

  let injuries = extraction.injuries;
  if (injuries.status !== "unknown" && (!injuries.evidence || !containsVerbatim(source, injuries.evidence))) {
    injuries = { status: "unknown", count: null, evidence: null };
    stripped.push("injuries");
  } else if (injuries.count !== null && (!injuries.evidence || !evidenceContainsNumber(injuries.evidence, injuries.count))) {
    injuries = { ...injuries, count: null };
    stripped.push("injuries.count");
  }

  const resourcesNeeded = extraction.resourcesNeeded.filter((need) => {
    const ok = containsVerbatim(source, need.evidence);
    if (!ok) stripped.push(`resourcesNeeded.${need.type}`);
    return ok;
  });

  const lifeThreatEvidence = extraction.lifeThreatEvidence.filter((quote) => {
    const ok = containsVerbatim(source, quote);
    if (!ok) stripped.push("lifeThreatEvidence");
    return ok;
  });

  const confidence = stripped.length > 0 ? Math.min(extraction.confidence, UNGROUNDED_CONFIDENCE_CAP) : extraction.confidence;

  return {
    extraction: { ...extraction, location, peopleCount, injuries, resourcesNeeded, lifeThreatEvidence, confidence },
    stripped,
  };
}
