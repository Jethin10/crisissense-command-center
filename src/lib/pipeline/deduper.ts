import type { Hazard, ResourceType } from "@/lib/domain/schema";
import type { Incident, ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { jaccard, normalizeForMatch, tokenize } from "@/lib/util/text";
import { effectiveReport, type EffectiveReport } from "./effective";
import { PRIORITY_RANK } from "./prioritizer";
import { detectLifeThreats } from "./rules/signals";

export const DEDUPER_VERSION = "deduper@1.3.0";
export const MERGE_WINDOW_MINUTES = 180;

function locationKey(item: EffectiveReport): string | null {
  if (!item.locationLabel) return null;
  return item.gazetteerId ? `gaz:${item.gazetteerId}` : `txt:${normalizeForMatch(item.locationLabel)}`;
}

function hazardsCompatible(a: Hazard, b: Hazard): boolean {
  if (a === b || a === "unknown" || b === "unknown") return true;
  const water = new Set<Hazard>(["flood", "cyclone", "embankment_breach"]);
  return water.has(a) && water.has(b);
}

/**
 * A shared place name is necessary but not sufficient: a town can have many incidents.
 * At least one corroborating signal must also agree (same headcount, shared life threat
 * or life-saving need, or substantially overlapping wording).
 */
function corroborates(a: EffectiveReport, b: EffectiveReport): boolean {
  // A matching headcount only corroborates together with the same hazard: "3 people" in one town is common by coincidence.
  if (a.peopleCount !== null && a.peopleCount === b.peopleCount && a.report.extraction.hazard === b.report.extraction.hazard) return true;
  const threatsA = new Set(detectLifeThreats(a.report.maskedText).map((threat) => threat.id));
  if (detectLifeThreats(b.report.maskedText).some((threat) => threatsA.has(threat.id))) return true;
  return jaccard(tokenize(a.report.maskedText), tokenize(b.report.maskedText)) >= 0.35;
}

function minutesBetween(a: string, b: string): number {
  return Math.abs(Date.parse(a) - Date.parse(b)) / 60_000;
}

function compare(a: EffectiveReport, b: EffectiveReport): number {
  return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] || b.report.priority.score - a.report.priority.score;
}

function toIncident(members: readonly [EffectiveReport, ...EffectiveReport[]]): Incident {
  const sorted = [...members].sort(compare);
  const primary = sorted[0] ?? members[0];
  const needs = new Set<ResourceType>();
  for (const member of members) for (const need of member.report.extraction.resourcesNeeded) needs.add(need.type);
  const counts = members.map((member) => member.peopleCount).filter((count): count is number => count !== null);
  const merged = members.length > 1;
  const spread = merged ? Math.round(Math.max(...members.map((m) => minutesBetween(m.report.receivedAt, primary.report.receivedAt)))) : 0;
  return {
    id: `inc-${primary.report.id}`,
    primaryReportId: primary.report.id,
    reportIds: sorted.map((member) => member.report.id),
    mergeReason: merged
      ? `Merged ${members.length} reports: same location "${primary.locationLabel ?? ""}" (${primary.gazetteerId ? "gazetteer match" : "identical place name"}), compatible hazard, corroborating details, within ${spread} min`
      : null,
    priority: { ...primary.report.priority, level: primary.priority },
    hazard: primary.report.extraction.hazard,
    locationLabel: primary.locationLabel,
    // Duplicate reports describe the same people: take the largest stated count, never the sum.
    peopleCount: counts.length > 0 ? Math.max(...counts) : null,
    needs: [...needs],
  };
}

/**
 * Deduper agent. Merges reports of the same incident only when BOTH carry location evidence that
 * resolves to the same place, hazards are compatible, they arrived within the window and at least
 * one corroborating signal agrees (same headcount and hazard, same kind of life threat, or overlapping wording).
 * Reports without a location are never merged, whatever their text similarity.
 */
export function dedupe(reports: readonly TriagedReport[], reviews: Readonly<Record<string, ReviewRecord>> = {}): Incident[] {
  const active = reports.map((report) => effectiveReport(report, reviews[report.id])).filter((item) => !item.rejected);
  const clusters: Array<[EffectiveReport, ...EffectiveReport[]]> = [];
  const byKey = new Map<string, Array<[EffectiveReport, ...EffectiveReport[]]>>();

  for (const item of [...active].sort((a, b) => Date.parse(a.report.receivedAt) - Date.parse(b.report.receivedAt))) {
    const key = locationKey(item);
    if (!key) {
      clusters.push([item]);
      continue;
    }
    const candidates = byKey.get(key) ?? [];
    const target = candidates.find((cluster) =>
      cluster.every(
        (member) =>
          hazardsCompatible(member.report.extraction.hazard, item.report.extraction.hazard) &&
          corroborates(member, item) &&
          minutesBetween(member.report.receivedAt, item.report.receivedAt) <= MERGE_WINDOW_MINUTES,
      ),
    );
    if (target) {
      target.push(item);
    } else {
      const cluster: [EffectiveReport, ...EffectiveReport[]] = [item];
      candidates.push(cluster);
      clusters.push(cluster);
      byKey.set(key, candidates);
    }
  }

  return clusters.map(toIncident).sort((a, b) => PRIORITY_RANK[b.priority.level] - PRIORITY_RANK[a.priority.level] || b.priority.score - a.priority.score);
}
