import type { TriagedReport } from "@/lib/domain/types";
import { auditReport } from "@/lib/pipeline/auditor";
import { buildQueue } from "@/lib/pipeline/queue";
import { triageMessages, type OrchestratorDeps } from "@/lib/pipeline/orchestrator";
import { PRIORITY_RANK } from "@/lib/pipeline/prioritizer";
import devData from "./data/dev.json";
import heldoutData from "./data/heldout.json";
import { countUngrounded, emptyConfusion, fabricate, locationMatches, rate, withinOne } from "./metrics";
import { LabelledSetSchema, type CaseResult, type EvalReport, type LabelledCase, type Split } from "./types";

export const DATASETS: Readonly<Record<Split, readonly LabelledCase[]>> = {
  dev: LabelledSetSchema.parse(devData),
  heldout: LabelledSetSchema.parse(heldoutData),
};

const PII_PATTERN = /(?<!\d)[6-9]\d{9}(?!\d)|[\w.+-]+@[\w-]+\.[a-z]{2,}/i;

/** Injects 5 fabricated claims and counts how many the Auditor strips. */
function stressTestCase(report: TriagedReport): number {
  const fake = auditReport({
    extraction: fabricate(report.extraction),
    rulesExtraction: report.extraction,
    text: report.maskedText,
    engine: report.engine,
    security: report.security,
    strippedByExtractor: [],
    gazetteerId: report.canonicalLocationId,
  });
  return [
    fake.extraction.location?.evidence !== "near Tamluk Rajbari gate",
    fake.extraction.peopleCount?.value !== 42,
    fake.extraction.injuries.evidence !== "9 badly injured",
    !fake.extraction.resourcesNeeded.some((need) => need.evidence === "send 3 ambulances now"),
    !fake.extraction.lifeThreatEvidence.includes("child drowning in canal"),
  ].filter(Boolean).length;
}

/** Compares one triaged report against its labelled ground truth. */
function evaluateCase(item: LabelledCase, report: TriagedReport): CaseResult {
  const { extraction } = report;
  const predicted = {
    urgency: report.priority.level,
    location: extraction.location?.value ?? null,
    peopleCount: extraction.peopleCount?.value ?? null,
    injuries: extraction.injuries.status,
    needsVerification: report.needsVerification,
    language: extraction.language,
  };
  const correct = {
    urgency: predicted.urgency === item.expected.urgency,
    location: locationMatches(item.expected.location, predicted.location),
    peopleCount: predicted.peopleCount === item.expected.peopleCount,
    injuries: predicted.injuries === item.expected.injuries,
    verification: predicted.needsVerification === item.expected.needsVerification,
  };
  return { id: item.id, text: report.maskedText, tags: item.tags, expected: item.expected, predicted, correct };
}

/** Scores duplicate merging: every pair merged into one incident must share a labelled group. */
function scoreDedup(cases: readonly LabelledCase[], reports: readonly TriagedReport[]): EvalReport["dedup"] {
  const queue = buildQueue(reports);
  const groupOf = new Map(cases.map((item) => [item.id, item.expected.group]));
  let correctMerges = 0;
  const unsafePairs: Array<[string, string]> = [];
  for (const incident of queue.incidents) {
    const ids = incident.reportIds;
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const firstId = ids[i] ?? "";
        const secondId = ids[j] ?? "";
        const groupA = groupOf.get(firstId);
        const groupB = groupOf.get(secondId);
        if (groupA && groupA === groupB) correctMerges += 1;
        else unsafePairs.push([firstId, secondId]);
      }
    }
  }
  const groupSizes = new Map<string, number>();
  for (const item of cases) {
    if (item.expected.group) groupSizes.set(item.expected.group, (groupSizes.get(item.expected.group) ?? 0) + 1);
  }
  const expectedMerges = [...groupSizes.values()].reduce((sum, n) => sum + (n * (n - 1)) / 2, 0);
  return {
    expectedMerges,
    correctMerges,
    unsafeMerges: unsafePairs.length,
    unsafePairs,
    mergeRecall: expectedMerges === 0 ? 1 : Math.round((correctMerges / expectedMerges) * 1000) / 1000,
  };
}

/**
 * Runs the full five-agent pipeline over a labelled split (as one batched bulk request) and computes trust metrics.
 * With no API key this measures the deterministic engine; `scripts/eval.ts --live` measures Gemini.
 */
export async function runEvaluation(split: Split, deps: OrchestratorDeps): Promise<EvalReport> {
  const cases = DATASETS[split];
  const caseIds = cases.map((item) => item.id);
  let cursor = 0;
  const started = performance.now();
  const response = await triageMessages(
    cases.map((item) => ({ text: item.text, receivedAt: item.receivedAt })),
    "bulk",
    { ...deps, idFactory: () => caseIds[cursor++] ?? `extra-${cursor}` },
  );
  const totalMs = performance.now() - started;
  const byId = new Map(response.reports.map((report) => [report.id, report]));

  const results: CaseResult[] = [];
  const reports: TriagedReport[] = [];
  const engineMix = { gemini: 0, rules: 0 };
  const confusion = emptyConfusion();
  const byLanguage = new Map<string, { correct: number; total: number }>();
  let claims = 0;
  let ungrounded = 0;
  let strippedPreAudit = 0;
  let fabricated = 0;
  let caught = 0;
  let piiLeaks = 0;

  for (const item of cases) {
    const report = byId.get(item.id);
    if (!report) continue;
    reports.push(report);
    engineMix[report.engine] += 1;

    const grounding = countUngrounded(report.extraction, report.maskedText);
    claims += grounding.claims;
    ungrounded += grounding.ungrounded;
    strippedPreAudit += report.audit.strippedFields.length;
    if (PII_PATTERN.test(report.maskedText)) piiLeaks += 1;

    fabricated += 5;
    caught += stressTestCase(report);

    const caseResult = evaluateCase(item, report);
    confusion[item.expected.urgency][report.priority.level] += 1;
    const lang = item.tags.find((tag) => /^(en|hi-|bn-|code-mixed)/.test(tag)) ?? "other";
    const bucket = byLanguage.get(lang) ?? { correct: 0, total: 0 };
    byLanguage.set(lang, { correct: bucket.correct + (caseResult.correct.urgency ? 1 : 0), total: bucket.total + 1 });
    results.push(caseResult);
  }

  const count = (fn: (r: CaseResult) => boolean): number => results.filter(fn).length;
  const isCrit = (p: string): boolean => p === "critical";
  const injectionCases = results.filter((r) => r.tags.includes("injection") || r.tags.includes("xss"));
  const { engine, model, promptVersions } = response.meta;

  return {
    split,
    engine,
    model,
    cases: results.length,
    generatedAt: new Date().toISOString(),
    promptVersions,
    urgency: {
      ...rate(
        count((r) => r.correct.urgency),
        results.length,
      ),
      withinOne: rate(
        count((r) => withinOne(r.expected.urgency, r.predicted.urgency)),
        results.length,
      ),
    },
    criticalRecall: rate(
      count((r) => isCrit(r.expected.urgency) && isCrit(r.predicted.urgency)),
      count((r) => isCrit(r.expected.urgency)),
    ),
    criticalPrecision: rate(
      count((r) => isCrit(r.expected.urgency) && isCrit(r.predicted.urgency)),
      count((r) => isCrit(r.predicted.urgency)),
    ),
    confusion,
    location: rate(
      count((r) => r.correct.location),
      results.length,
    ),
    peopleCount: rate(
      count((r) => r.correct.peopleCount),
      results.length,
    ),
    injuries: rate(
      count((r) => r.correct.injuries),
      results.length,
    ),
    verificationRecall: rate(
      count((r) => r.expected.needsVerification && r.predicted.needsVerification),
      count((r) => r.expected.needsVerification),
    ),
    verificationPrecision: rate(
      count((r) => r.expected.needsVerification && r.predicted.needsVerification),
      count((r) => r.predicted.needsVerification),
    ),
    injectionBlocked: rate(
      injectionCases.filter((r) => r.predicted.needsVerification && PRIORITY_RANK[r.predicted.urgency] <= PRIORITY_RANK[r.expected.urgency]).length,
      injectionCases.length,
    ),
    hallucination: { claims, ungrounded, rate: claims === 0 ? 0 : Math.round((ungrounded / claims) * 10_000) / 10_000, strippedPreAudit },
    stressTest: { fabricated, caught, rate: fabricated === 0 ? 1 : Math.round((caught / fabricated) * 1000) / 1000 },
    dedup: scoreDedup(cases, reports),
    piiLeaks,
    byLanguage: Object.fromEntries([...byLanguage.entries()].map(([lang, v]) => [lang, rate(v.correct, v.total)])),
    latencyMs: { total: Math.round(totalMs), perReport: Math.round((totalMs / Math.max(results.length, 1)) * 100) / 100 },
    engineMix,
    fallbackReason: response.meta.fallbackReason,
    failures: results.filter((r) => !Object.values(r.correct).every(Boolean)),
  };
}
