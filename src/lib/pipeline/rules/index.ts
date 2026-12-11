import type { Extraction } from "@/lib/domain/schema";
import { detectPrank } from "@/lib/security/prank";
import { detectLanguage } from "../language";
import { prioritize } from "../prioritizer";
import { extractLocation } from "./location";
import { extractInjuries, extractPeopleCount } from "./people";
import { detectHazard, detectLifeThreats, detectResources } from "./signals";

export const RULES_ENGINE_VERSION = "rules-extractor@2.0.0";

export interface RulesExtraction {
  extraction: Extraction;
  gazetteerId: string | null;
}

function confidenceFor(parts: { location: boolean; hazard: boolean; needs: boolean; people: boolean; prank: boolean; tokens: number }): number {
  let confidence = 0.45;
  if (parts.location) confidence += 0.2;
  if (parts.hazard) confidence += 0.12;
  if (parts.needs) confidence += 0.08;
  if (parts.people) confidence += 0.05;
  if (parts.tokens < 4) confidence -= 0.2;
  if (parts.prank) confidence -= 0.25;
  return Math.round(Math.max(0.05, Math.min(0.9, confidence)) * 100) / 100;
}

/**
 * Deterministic multilingual extractor. Used as the offline fallback when Gemini is unavailable,
 * and as the baseline the evaluation harness measures. Every value it emits carries verbatim evidence.
 */
export function extractWithRules(text: string): RulesExtraction {
  const language = detectLanguage(text);
  const { location, gazetteerId } = extractLocation(text);
  const peopleCount = extractPeopleCount(text);
  const injuries = extractInjuries(text);
  const hazard = detectHazard(text);
  const threats = detectLifeThreats(text);
  const resourcesNeeded = detectResources(text, threats, hazard);
  const prank = detectPrank(text);
  const tokens = text.split(/\s+/).filter(Boolean).length;

  const draft: Extraction = {
    language: language.language,
    location,
    peopleCount,
    injuries,
    resourcesNeeded,
    hazard: hazard.hazard,
    urgency: "low",
    confidence: confidenceFor({
      location: location !== null,
      hazard: hazard.hazard !== "unknown",
      needs: resourcesNeeded.length > 0,
      people: peopleCount !== null,
      prank: prank.suspected,
      tokens,
    }),
    reason: "pending",
    lifeThreatEvidence: threats.map((threat) => threat.evidence).slice(0, 6),
    possiblePrank: prank.suspected,
  };

  const assessment = prioritize({
    extraction: draft,
    text,
    engine: "rules",
    security: { injectionSuspected: false, prankSuspected: prank.suspected },
  });

  const reason = assessment.reasons.slice(0, 3).join("; ") || "No clear emergency signals found";
  return { extraction: { ...draft, urgency: assessment.level, reason: reason.slice(0, 400) }, gazetteerId };
}
