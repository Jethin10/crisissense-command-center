import { describe, expect, it } from "vitest";
import { countUngrounded, emptyConfusion, fabricate, locationMatches, rate, withinOne } from "@/lib/eval/metrics";
import { DATASETS, runEvaluation } from "@/lib/eval/runEval";
import { extraction, RULES_CONFIG } from "./fixtures";

describe("metric helpers", () => {
  it("computes rates", () => {
    expect(rate(1, 4)).toEqual({ correct: 1, total: 4, rate: 0.25 });
    expect(rate(0, 0).rate).toBe(1);
  });
  it("matches locations via gazetteer, free text and null", () => {
    expect(locationMatches("Contai (Kanthi)", "Kanthi")).toBe(true);
    expect(locationMatches(["Durgachak", "Haldia"], "Haldia")).toBe(true);
    expect(locationMatches("Kalinagar", "Kalinagar village")).toBe(true);
    expect(locationMatches(null, null)).toBe(true);
    expect(locationMatches(null, "Haldia")).toBe(false);
    expect(locationMatches("Tamluk", "Haldia")).toBe(false);
  });
  it("checks urgency distance and builds an empty confusion matrix", () => {
    expect(withinOne("critical", "high")).toBe(true);
    expect(withinOne("critical", "medium")).toBe(false);
    expect(emptyConfusion().critical.low).toBe(0);
  });
  it("counts ungrounded claims and fabricates every field for the stress test", () => {
    const fake = fabricate(extraction());
    const counted = countUngrounded(fake, "unrelated text");
    expect(counted.claims).toBe(5);
    expect(counted.ungrounded).toBe(5);
  });
});

describe("labelled datasets", () => {
  it("are schema-valid, unique and cover every language and adversarial category", () => {
    const all = [...DATASETS.dev, ...DATASETS.heldout];
    expect(new Set(all.map((item) => item.id)).size).toBe(all.length);
    const tags = new Set(all.flatMap((item) => item.tags));
    for (const tag of [
      "en",
      "hi-roman",
      "bn-roman",
      "hi-script",
      "bn-script",
      "code-mixed",
      "injection",
      "prank",
      "no-location",
      "numeric-trap",
      "duplicate",
      "typo",
    ]) {
      expect(tags).toContain(tag);
    }
  });
});

describe("evaluation regression gate (deterministic engine)", () => {
  it("holds the safety invariants and accuracy floors on the held-out set", async () => {
    const report = await runEvaluation("heldout", { config: RULES_CONFIG });
    expect(report.cases).toBe(DATASETS.heldout.length);
    expect(report.engineMix).toEqual({ gemini: 0, rules: DATASETS.heldout.length });
    expect(report.hallucination.ungrounded).toBe(0);
    expect(report.stressTest.rate).toBe(1);
    expect(report.dedup.unsafeMerges).toBe(0);
    expect(report.piiLeaks).toBe(0);
    expect(report.urgency.rate).toBeGreaterThanOrEqual(0.7);
    expect(report.urgency.withinOne.rate).toBeGreaterThanOrEqual(0.85);
    expect(report.location.rate).toBeGreaterThanOrEqual(0.95);
    expect(report.verificationRecall.rate).toBeGreaterThanOrEqual(0.9);
  });
  it("keeps dev-set accuracy from regressing", async () => {
    const report = await runEvaluation("dev", { config: RULES_CONFIG });
    expect(report.urgency.rate).toBeGreaterThanOrEqual(0.9);
    expect(report.criticalRecall.rate).toBe(1);
    expect(report.dedup).toMatchObject({ unsafeMerges: 0, mergeRecall: 1 });
  });
});
