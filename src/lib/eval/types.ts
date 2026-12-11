import { z } from "zod";
import { INJURY_STATUSES, PRIORITIES, type Priority } from "@/lib/domain/schema";

export const LabelledCaseSchema = z.object({
  id: z.string(),
  text: z.string().min(1),
  receivedAt: z.iso.datetime(),
  expected: z.object({
    urgency: z.enum(PRIORITIES),
    location: z.union([z.string(), z.array(z.string()).min(1), z.null()]),
    peopleCount: z.number().int().positive().nullable(),
    injuries: z.enum(INJURY_STATUSES),
    needsVerification: z.boolean(),
    group: z.string().nullable(),
  }),
  tags: z.array(z.string()),
});
export type LabelledCase = z.infer<typeof LabelledCaseSchema>;
export const LabelledSetSchema = z.array(LabelledCaseSchema).min(1);

export type Split = "dev" | "heldout";

export interface Rate {
  correct: number;
  total: number;
  rate: number;
}

export interface CaseResult {
  id: string;
  text: string;
  tags: string[];
  expected: LabelledCase["expected"];
  predicted: {
    urgency: Priority;
    location: string | null;
    peopleCount: number | null;
    injuries: string;
    needsVerification: boolean;
    language: string;
  };
  correct: { urgency: boolean; location: boolean; peopleCount: boolean; injuries: boolean; verification: boolean };
}

export interface EvalReport {
  split: Split;
  engine: string;
  model: string | null;
  cases: number;
  generatedAt: string;
  promptVersions: Record<string, string>;
  urgency: Rate & { withinOne: Rate };
  criticalRecall: Rate;
  criticalPrecision: Rate;
  confusion: Record<string, Record<string, number>>;
  location: Rate;
  peopleCount: Rate;
  injuries: Rate;
  verificationRecall: Rate;
  verificationPrecision: Rate;
  injectionBlocked: Rate;
  hallucination: { claims: number; ungrounded: number; rate: number; strippedPreAudit: number };
  stressTest: { fabricated: number; caught: number; rate: number };
  dedup: { expectedMerges: number; correctMerges: number; unsafeMerges: number; mergeRecall: number; unsafePairs: Array<[string, string]> };
  piiLeaks: number;
  byLanguage: Record<string, Rate>;
  /** Whole split sent through the batched pipeline once: total wall time and amortised cost per report. */
  latencyMs: { total: number; perReport: number };
  /** How many reports each engine actually produced - a live run that silently fell back is visible here. */
  engineMix: { gemini: number; rules: number };
  fallbackReason: string | null;
  failures: CaseResult[];
}
