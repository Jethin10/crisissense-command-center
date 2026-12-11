/**
 * Structured-output models often express "absent" as an empty placeholder ({ value: 0, evidence: "" },
 * count: 0, "") instead of null, even when the schema marks the field nullable. This maps those
 * placeholders to null BEFORE Zod validation. It only ever removes information - it never invents a value -
 * so "unknown stays unknown" holds and genuinely malformed output is still rejected by Zod.
 */

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const blank = (value: unknown): boolean => value === undefined || value === null || (typeof value === "string" && value.trim() === "");

function groundedOrNull(value: unknown, isEmptyValue: (v: unknown) => boolean): unknown {
  if (!isObject(value)) return value ?? null;
  return isEmptyValue(value.value) || blank(value.evidence) ? null : value;
}

const emptyNumber = (v: unknown): boolean => typeof v !== "number" || v <= 0;

function normalizeInjuries(value: unknown): unknown {
  if (!isObject(value)) return value;
  const evidence = blank(value.evidence) ? null : value.evidence;
  const count = typeof value.count === "number" && value.count > 0 ? value.count : null;
  // A claimed injury status with no quote cannot be grounded: treat as unknown rather than fail the item.
  const status = evidence === null && value.status !== "unknown" ? "unknown" : value.status;
  return { ...value, status, count: status === "unknown" ? null : count, evidence: status === "unknown" ? null : evidence };
}

export function normalizeLlmItem(item: unknown): unknown {
  if (!isObject(item)) return item;
  return {
    ...item,
    location: groundedOrNull(item.location, blank),
    peopleCount: groundedOrNull(item.peopleCount, emptyNumber),
    injuries: normalizeInjuries(item.injuries),
    resourcesNeeded: Array.isArray(item.resourcesNeeded)
      ? item.resourcesNeeded.filter((need) => isObject(need) && !blank(need.evidence))
      : item.resourcesNeeded,
    lifeThreatEvidence: Array.isArray(item.lifeThreatEvidence) ? item.lifeThreatEvidence.filter((quote) => !blank(quote)) : item.lifeThreatEvidence,
    confidence: typeof item.confidence === "number" ? Math.min(1, Math.max(0, item.confidence)) : item.confidence,
  };
}

/** Returns the raw result items (normalised) so each can be validated on its own. */
export function normalizeLlmBatch(data: unknown): unknown[] {
  if (!isObject(data) || !Array.isArray(data.results)) return [];
  return data.results.map(normalizeLlmItem);
}
