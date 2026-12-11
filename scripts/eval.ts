/**
 * Reproducible evaluation run.
 *   npm run eval            -> deterministic engine on dev + held-out, writes eval/results.json
 *   npm run eval:live       -> same with Gemini (needs GEMINI_API_KEY), writes eval/results.live.json
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { readGeminiConfig } from "@/lib/ai/config";
import { runEvaluation } from "@/lib/eval/runEval";
import type { EvalReport } from "@/lib/eval/types";

const live = process.argv.includes("--live");
const config = readGeminiConfig(live ? process.env : {});
if (live && !config.apiKey) {
  console.error("--live needs GEMINI_API_KEY");
  process.exit(1);
}

const pct = (r: { rate: number; correct: number; total: number }): string => `${(r.rate * 100).toFixed(1)}% (${r.correct}/${r.total})`;

function summary(report: EvalReport): string {
  return [
    `split=${report.split} engine=${report.engine}${report.model ? ` model=${report.model}` : ""} n=${report.cases} engineMix=${JSON.stringify(report.engineMix)}${report.fallbackReason ? ` fallback=${report.fallbackReason}` : ""}`,
    `  urgency exact      ${pct(report.urgency)}   within-one ${pct(report.urgency.withinOne)}`,
    `  critical recall    ${pct(report.criticalRecall)}   precision ${pct(report.criticalPrecision)}`,
    `  location           ${pct(report.location)}`,
    `  people count       ${pct(report.peopleCount)}`,
    `  injuries           ${pct(report.injuries)}`,
    `  verification       recall ${pct(report.verificationRecall)}   precision ${pct(report.verificationPrecision)}`,
    `  injection blocked  ${pct(report.injectionBlocked)}`,
    `  hallucination      ${report.hallucination.ungrounded}/${report.hallucination.claims} claims (${(report.hallucination.rate * 100).toFixed(2)}%), stripped pre-audit ${report.hallucination.strippedPreAudit}`,
    `  stress test        auditor caught ${report.stressTest.caught}/${report.stressTest.fabricated} fabricated claims`,
    `  dedup              ${report.dedup.correctMerges}/${report.dedup.expectedMerges} expected merges, ${report.dedup.unsafeMerges} unsafe merges${report.dedup.unsafeMerges ? ` ${JSON.stringify(report.dedup.unsafePairs)}` : ""}`,
    `  pii leaks          ${report.piiLeaks}`,
    `  latency            ${report.latencyMs.total} ms total, ${report.latencyMs.perReport} ms per report (batched)`,
  ].join("\n");
}

const results: EvalReport[] = [];
const only = process.argv.find((arg) => arg.startsWith("--split="))?.slice("--split=".length);
const splits = (["dev", "heldout"] as const).filter((split) => !only || split === only);
for (const split of splits) {
  const report = await runEvaluation(split, { config });
  results.push(report);
  console.log(summary(report));
  for (const failure of report.failures) {
    const wrong = Object.entries(failure.correct)
      .filter(([, ok]) => !ok)
      .map(([field]) => field);
    console.log(`    x ${failure.id} [${wrong.join(",")}] expected=${JSON.stringify(failure.expected)} got=${JSON.stringify(failure.predicted)}`);
  }
}
mkdirSync("eval", { recursive: true });
writeFileSync(live ? "eval/results.live.json" : "eval/results.json", `${JSON.stringify(results, null, 2)}\n`);
