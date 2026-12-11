import type { GroundedResource, Hazard, ResourceType } from "@/lib/domain/schema";
import {
  HAZARD_IMPLIED_RESOURCES,
  HAZARD_RULES,
  LIFE_THREAT_RULES,
  RESOURCE_RULES,
  THREAT_IMPLIED_RESOURCES,
  VULNERABLE_PATTERN,
  type LifeThreatId,
} from "@/lib/knowledge/lexicon";

export interface HazardMatch {
  hazard: Hazard;
  evidence: string | null;
}

export interface ThreatMatch {
  id: LifeThreatId;
  evidence: string;
}

export function detectHazard(text: string): HazardMatch {
  for (const rule of HAZARD_RULES) {
    const match = rule.pattern.exec(text);
    if (match) return { hazard: rule.id, evidence: match[0] };
  }
  return { hazard: "unknown", evidence: null };
}

export function detectLifeThreats(text: string): ThreatMatch[] {
  return LIFE_THREAT_RULES.flatMap((rule) => {
    const match = rule.pattern.exec(text);
    return match ? [{ id: rule.id, evidence: match[0] }] : [];
  });
}

export function detectVulnerable(text: string): string | null {
  return VULNERABLE_PATTERN.exec(text)?.[0] ?? null;
}

/**
 * Resources: explicit requests first, then needs implied by life threats or hazard
 * (evidenced by the threat/hazard phrase itself, so every resource stays grounded).
 */
export function detectResources(text: string, threats: readonly ThreatMatch[], hazard: HazardMatch): GroundedResource[] {
  const found = new Map<ResourceType, string>();
  for (const rule of RESOURCE_RULES) {
    const match = rule.pattern.exec(text);
    if (match) found.set(rule.id, match[0]);
  }
  for (const threat of threats) {
    for (const resource of THREAT_IMPLIED_RESOURCES[threat.id]) {
      if (!found.has(resource)) found.set(resource, threat.evidence);
    }
  }
  if (hazard.evidence) {
    for (const resource of HAZARD_IMPLIED_RESOURCES[hazard.hazard] ?? []) {
      if (!found.has(resource)) found.set(resource, hazard.evidence);
    }
  }
  return [...found.entries()].map(([type, evidence]) => ({ type, evidence }));
}
