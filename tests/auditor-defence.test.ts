import { describe, expect, it, vi } from "vitest";
import { triageMessages } from "@/lib/pipeline/orchestrator";
import { extraction, RULES_CONFIG } from "./fixtures";

// Simulate a faulty extractor that lets a hallucinated location and life threat through its own gate.
vi.mock("@/lib/pipeline/extractor", () => ({
  extractBatch: vi.fn(async (inputs: Array<{ id: string }>) => ({
    outputs: new Map(
      inputs.map((input) => [
        input.id,
        {
          extraction: extraction({
            location: { value: "Tamluk", evidence: "Tamluk" },
            lifeThreatEvidence: ["people drowning"],
            urgency: "critical",
            confidence: 0.99,
          }),
          rulesExtraction: extraction(),
          engine: "gemini",
          model: "faulty",
          stripped: [],
          gazetteerId: "tamluk",
        },
      ]),
    ),
    engine: "gemini",
    model: "faulty",
    fallbackReason: null,
    cacheHits: 0,
  })),
}));

describe("auditor as independent second line of defence", () => {
  it("strips what a faulty extractor let through, re-ranks and quarantines", async () => {
    const response = await triageMessages([{ text: "need food please" }], "text", { config: RULES_CONFIG });
    const report = response.reports[0];
    expect(report?.extraction.location).toBeNull();
    expect(report?.extraction.lifeThreatEvidence).toEqual([]);
    expect(report?.coordinates).toBeNull();
    expect(report?.audit.violations).toBeGreaterThan(0);
    expect(report?.priority.level).not.toBe("critical");
    expect(report?.verificationReasons.map((reason) => reason.code)).toContain("hallucination_stripped");
  });
});
