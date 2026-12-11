import type { Extraction } from "@/lib/domain/schema";
import type { TriagedReport } from "@/lib/domain/types";
import { readGeminiConfig } from "@/lib/ai/config";
import { triageMessages } from "@/lib/pipeline/orchestrator";

export const RULES_CONFIG = readGeminiConfig({});

export function extraction(overrides: Partial<Extraction> = {}): Extraction {
  return {
    language: "english",
    location: null,
    peopleCount: null,
    injuries: { status: "unknown", count: null, evidence: null },
    resourcesNeeded: [],
    hazard: "unknown",
    urgency: "low",
    confidence: 0.8,
    reason: "test",
    lifeThreatEvidence: [],
    possiblePrank: false,
    ...overrides,
  };
}

let counter = 0;

/** Runs the real per-report pipeline (rule engine) on one message. */
export async function triageOne(text: string, receivedAt = "2026-12-11T20:00:00.000Z"): Promise<TriagedReport> {
  counter += 1;
  const id = `t-${counter}`;
  const response = await triageMessages([{ text, receivedAt }], "text", { config: RULES_CONFIG, idFactory: () => id });
  const report = response.reports[0];
  if (!report) throw new Error("no report produced");
  return report;
}
