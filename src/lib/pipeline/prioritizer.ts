import type { Extraction, Hazard, Priority } from "@/lib/domain/schema";
import type { Engine, PriorityAssessment, SecurityAssessment } from "@/lib/domain/types";
import { RESOURCE_TIER } from "@/lib/knowledge/units";
import { ANIMAL_PATTERN, HELP_REQUEST_PATTERN, type LifeThreatId } from "@/lib/knowledge/lexicon";
import { detectLifeThreats, detectVulnerable, type ThreatMatch } from "./rules/signals";

export const PRIORITIZER_VERSION = "prioritizer@2.2.0";

export const PRIORITY_RANK: Readonly<Record<Priority, number>> = { critical: 3, high: 2, medium: 1, low: 0 };
const BY_RANK: readonly Priority[] = ["low", "medium", "high", "critical"];

const HAZARD_BASE: Readonly<Record<Hazard, number>> = {
  embankment_breach: 30,
  building_collapse: 30,
  landslide: 30,
  fire: 30,
  electrical: 25,
  flood: 22,
  cyclone: 22,
  medical: 20,
  other: 10,
  unknown: 5,
};

/** Any one of these forces Critical regardless of every other signal (life-safety floor). */
const IMMEDIATE_THREATS: ReadonlySet<LifeThreatId> = new Set([
  "drowning",
  "washed_away",
  "unconscious",
  "under_debris",
  "labour",
  "cardiac",
  "snakebite",
  "severe_bleeding",
  "live_wire",
  "oxygen",
]);

const THREAT_LABEL: Readonly<Record<LifeThreatId, string>> = {
  trapped: "people trapped",
  on_roof: "people sheltering on a roof",
  drowning: "drowning risk",
  washed_away: "person swept away",
  unconscious: "unconscious / not breathing",
  severe_bleeding: "bleeding",
  labour: "woman in labour",
  cardiac: "cardiac emergency",
  snakebite: "snakebite",
  rising_water: "water rising",
  under_debris: "people under debris",
  missing_person: "missing person",
  live_wire: "live wire / electrocution risk",
  oxygen: "oxygen supply failing",
};

export function levelFromScore(score: number): Priority {
  if (score >= 70) return "critical";
  if (score >= 45) return "high";
  if (score >= 25) return "medium";
  return "low";
}

export function maxPriority(a: Priority, b: Priority): Priority {
  return PRIORITY_RANK[a] >= PRIORITY_RANK[b] ? a : b;
}

function raiseOne(level: Priority): Priority {
  return BY_RANK[Math.min(PRIORITY_RANK[level] + 1, 3)] ?? level;
}

function quote(evidence: string): string {
  return `"${evidence.length > 40 ? `${evidence.slice(0, 37)}...` : evidence}"`;
}

interface PrioritizeInput {
  extraction: Extraction;
  text: string;
  engine: Engine;
  security: Pick<SecurityAssessment, "injectionSuspected" | "prankSuspected">;
}

function peoplePoints(count: number | null): number {
  if (count === null) return 0;
  if (count >= 100) return 15;
  if (count >= 20) return 12;
  if (count >= 5) return 8;
  return 3;
}

const WATER_HAZARDS: ReadonlySet<Hazard> = new Set(["flood", "cyclone", "embankment_breach"]);

interface FloorContext {
  threats: readonly ThreatMatch[];
  extraction: Extraction;
  vulnerable: boolean;
  helpRequested: boolean;
}

interface FloorRule {
  level: Priority;
  applies: (ctx: FloorContext, ids: ReadonlySet<LifeThreatId>) => boolean;
  why: (ctx: FloorContext) => string;
}

/**
 * Minimum levels, checked in order. Each rule is a documented safety policy, so the reason shown
 * to the operator names the rule that fired.
 */
const FLOOR_RULES: readonly FloorRule[] = [
  {
    level: "critical",
    applies: (ctx) => ctx.threats.some((threat) => IMMEDIATE_THREATS.has(threat.id)),
    why: (ctx) => {
      const threat = ctx.threats.find((t) => IMMEDIATE_THREATS.has(t.id));
      return threat ? `life-safety floor: ${THREAT_LABEL[threat.id]} ${quote(threat.evidence)}` : "life-safety floor";
    },
  },
  {
    level: "critical",
    applies: (ctx, ids) =>
      (ids.has("trapped") || ids.has("on_roof")) &&
      (ids.has("rising_water") || ctx.extraction.hazard === "fire" || (ids.has("trapped") && WATER_HAZARDS.has(ctx.extraction.hazard))),
    why: (ctx) => `life-safety floor: people trapped by ${ctx.extraction.hazard === "fire" ? "fire" : "rising water"}`,
  },
  {
    level: "critical",
    applies: (ctx, ids) =>
      ids.has("missing_person") && (WATER_HAZARDS.has(ctx.extraction.hazard) || ctx.extraction.resourcesNeeded.some((n) => n.type === "rescue_boat")),
    why: () => "life-safety floor: person missing in water or storm",
  },
  {
    level: "high",
    applies: (_ctx, ids) => ids.has("trapped") || ids.has("on_roof") || ids.has("missing_person") || ids.has("rising_water"),
    why: () => "people at risk need rescue or evacuation",
  },
  { level: "high", applies: (ctx) => ctx.extraction.injuries.status === "reported", why: () => "injuries reported" },
  {
    level: "high",
    applies: (ctx) => ctx.vulnerable && (WATER_HAZARDS.has(ctx.extraction.hazard) || ctx.extraction.hazard === "medical"),
    why: () => "vulnerable people exposed to the hazard",
  },
  {
    level: "high",
    applies: (ctx) => ["fire", "embankment_breach", "building_collapse"].includes(ctx.extraction.hazard) && ctx.extraction.injuries.status !== "none_reported",
    why: (ctx) => `${ctx.extraction.hazard.replace(/_/g, " ")} is an escalating hazard`,
  },
  {
    level: "medium",
    applies: (ctx) => ctx.extraction.resourcesNeeded.length > 0 || (ctx.helpRequested && ctx.extraction.hazard !== "unknown"),
    why: () => "actionable request for relief",
  },
];

function applyFloors(ctx: FloorContext): { floor: Priority; why: string | null } {
  const ids = new Set(ctx.threats.map((threat) => threat.id));
  const rule = FLOOR_RULES.find((candidate) => candidate.applies(ctx, ids));
  return rule ? { floor: rule.level, why: rule.why(ctx) } : { floor: "low", why: null };
}

/** Drops "swept away" when the text is about animals and no person is mentioned. */
function humanThreats(text: string, threats: readonly ThreatMatch[]): ThreatMatch[] {
  if (!ANIMAL_PATTERN.test(text) || PEOPLE_HINT.test(text)) return [...threats];
  return threats.filter((threat) => threat.id !== "washed_away" && threat.id !== "drowning");
}

const PEOPLE_HINT = /\b(?:people|person|man|woman|child|baby|log|jon|lok|manush|bachch?a|bacch?e|chele|meye|family|poribar)\b|মানুষ|জন|শিশু|लोग|बच्च/iu;

function scoreSignals(extraction: Extraction, threats: readonly ThreatMatch[], vulnerable: string | null): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = HAZARD_BASE[extraction.hazard];
  if (extraction.hazard !== "unknown") reasons.push(`Hazard: ${extraction.hazard.replace(/_/g, " ")}`);

  threats.forEach((threat, index) => {
    score += index === 0 ? 25 : 10;
    reasons.push(`${THREAT_LABEL[threat.id]} ${quote(threat.evidence)}`);
  });
  if (threats.length === 0 && extraction.lifeThreatEvidence.length > 0) {
    score += 15;
    reasons.push(`life threat noted ${quote(extraction.lifeThreatEvidence[0] ?? "")}`);
  }

  if (extraction.injuries.status === "reported") {
    const severe = (extraction.injuries.count ?? 0) >= 3;
    score += severe ? 20 : 15;
    reasons.push(extraction.injuries.count ? `${extraction.injuries.count} injured` : "injuries reported");
  }

  const people = extraction.peopleCount?.value ?? null;
  score += peoplePoints(people);
  if (people !== null) reasons.push(`${people} people affected`);

  if (vulnerable) {
    score += 10;
    reasons.push(`vulnerable people ${quote(vulnerable)}`);
  }

  if (extraction.resourcesNeeded.some((need) => RESOURCE_TIER[need.type] === 1)) score += 5;

  return { score: Math.max(0, Math.min(100, score)), reasons };
}

function applyModelEscalation(level: Priority, extraction: Extraction, injectionSuspected: boolean, reasons: string[]): Priority {
  if (injectionSuspected) {
    reasons.push("model urgency ignored: prompt-injection suspected");
    return level;
  }
  if (PRIORITY_RANK[extraction.urgency] <= PRIORITY_RANK[level]) return level;
  // Evidence-backed escalation: grounded life-threat quotes let Gemini lift the level fully;
  // an unsupported opinion may only nudge it one step.
  const quoteBacked = extraction.lifeThreatEvidence[0];
  const next = quoteBacked ? extraction.urgency : raiseOne(level);
  reasons.push(
    quoteBacked
      ? `raised to ${extraction.urgency} on Gemini's grounded evidence ${quote(quoteBacked)}`
      : `raised one level on Gemini assessment (${extraction.urgency})`,
  );
  return next;
}

/**
 * Prioritizer agent. Deterministic, explainable scoring with a life-safety floor.
 * The model's urgency can never lower the level. It can raise it fully when backed by grounded
 * life-threat evidence, otherwise by one step; it is ignored entirely when prompt injection is suspected.
 */
export function prioritize({ extraction, text, engine, security }: PrioritizeInput): PriorityAssessment {
  const threats = humanThreats(text, detectLifeThreats(text));
  const vulnerable = detectVulnerable(text);
  const { score, reasons } = scoreSignals(extraction, threats, vulnerable);
  let level = levelFromScore(score);

  const floor = applyFloors({ threats, extraction, vulnerable: vulnerable !== null, helpRequested: HELP_REQUEST_PATTERN.test(text) });
  if (PRIORITY_RANK[floor.floor] > PRIORITY_RANK[level]) {
    level = floor.floor;
    if (floor.why) {
      // The floor sentence already names its trigger; drop the now-redundant per-threat line.
      const why = floor.why;
      const rest = reasons.filter((reason) => !why.includes(reason));
      reasons.length = 0;
      reasons.push(why, ...rest);
    }
  }

  if (engine === "gemini") level = applyModelEscalation(level, extraction, security.injectionSuspected, reasons);
  if (extraction.location === null) reasons.push("location unknown: call back to confirm");
  if (security.prankSuspected) reasons.push("prank signals: verify before acting");

  return { level, score, reasons };
}

/** One readable sentence for queue cards. */
export function summarizeReasons(assessment: PriorityAssessment): string {
  const label = assessment.level.charAt(0).toUpperCase() + assessment.level.slice(1);
  return `${label} (${assessment.score}/100): ${assessment.reasons.slice(0, 4).join("; ") || "no specific risk signals"}.`;
}
