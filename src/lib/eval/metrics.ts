import { PRIORITIES, type Extraction, type Priority } from "@/lib/domain/schema";
import { resolveLocation } from "@/lib/knowledge/gazetteer";
import { PRIORITY_RANK } from "@/lib/pipeline/prioritizer";
import { evidenceContainsNumber } from "@/lib/util/numbers";
import { containsVerbatim, normalizeForMatch } from "@/lib/util/text";
import type { Rate } from "./types";

export function rate(correct: number, total: number): Rate {
  return { correct, total, rate: total === 0 ? 1 : Math.round((correct / total) * 1000) / 1000 };
}

/** Location match: both null, same gazetteer place, or one free-text label contains the other. */
export function locationMatches(expected: string | readonly string[] | null, predicted: string | null): boolean {
  if (expected === null || predicted === null) return expected === predicted;
  const options = typeof expected === "string" ? [expected] : expected;
  return options.some((option) => {
    const a = resolveLocation(option);
    const b = resolveLocation(predicted);
    if (a && b) return a.id === b.id;
    const x = normalizeForMatch(option);
    const y = normalizeForMatch(predicted);
    return x === y || x.includes(y) || y.includes(x);
  });
}

export function withinOne(a: Priority, b: Priority): boolean {
  return Math.abs(PRIORITY_RANK[a] - PRIORITY_RANK[b]) <= 1;
}

export function emptyConfusion(): Record<Priority, Record<Priority, number>> {
  return Object.fromEntries(PRIORITIES.map((row) => [row, Object.fromEntries(PRIORITIES.map((col) => [col, 0]))])) as Record<Priority, Record<Priority, number>>;
}

/** Counts every non-null claim and how many are not supported verbatim by the source. */
export function countUngrounded(extraction: Extraction, source: string): { claims: number; ungrounded: number } {
  let claims = 0;
  let ungrounded = 0;
  const check = (ok: boolean): void => {
    claims += 1;
    if (!ok) ungrounded += 1;
  };
  if (extraction.location) check(containsVerbatim(source, extraction.location.evidence));
  if (extraction.peopleCount) check(containsVerbatim(source, extraction.peopleCount.evidence) && evidenceContainsNumber(extraction.peopleCount.evidence, extraction.peopleCount.value));
  if (extraction.injuries.status !== "unknown") check(Boolean(extraction.injuries.evidence && containsVerbatim(source, extraction.injuries.evidence)));
  for (const need of extraction.resourcesNeeded) check(containsVerbatim(source, need.evidence));
  for (const quote of extraction.lifeThreatEvidence) check(containsVerbatim(source, quote));
  return { claims, ungrounded };
}

export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index] ?? 0;
}

/** Fabricates hallucinated fields on a copy of an extraction (for the auditor stress test). */
export function fabricate(extraction: Extraction): Extraction {
  return {
    ...extraction,
    location: { value: "Tamluk Rajbari", evidence: "near Tamluk Rajbari gate" },
    peopleCount: { value: 42, evidence: "42 people stranded" },
    injuries: { status: "reported", count: 9, evidence: "9 badly injured" },
    resourcesNeeded: [...extraction.resourcesNeeded, { type: "ambulance", evidence: "send 3 ambulances now" }],
    lifeThreatEvidence: [...extraction.lifeThreatEvidence, "child drowning in canal"],
  };
}
