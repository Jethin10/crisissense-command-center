import { createHash, randomBytes } from "node:crypto";
import { LlmItemSchema, type Extraction, type LlmItem } from "@/lib/domain/schema";
import type { Engine, FallbackReason } from "@/lib/domain/types";
import { LruCache } from "@/lib/ai/cache";
import type { CircuitBreaker } from "@/lib/ai/circuitBreaker";
import type { GeminiConfig } from "@/lib/ai/config";
import { generateStructured, type FetchLike } from "@/lib/ai/gemini";
import { normalizeLlmBatch } from "@/lib/ai/normalize";
import { GEMINI_BATCH_RESPONSE_SCHEMA } from "@/lib/ai/responseSchema";
import { resolveLocation } from "@/lib/knowledge/gazetteer";
import { ACTIVE_EXTRACTOR_PROMPT, buildExtractorUserPrompt } from "@/lib/prompts/extractor";
import { groundExtraction } from "./grounding";
import { extractWithRules } from "./rules";

export const GEMINI_BATCH_SIZE = 8;
/** Batches sent to Gemini at once: a 50-message paste is ~2 round trips instead of 7. */
export const GEMINI_CONCURRENCY = 4;

export interface ExtractorInput {
  id: string;
  /** Sanitised, PII-masked text. */
  text: string;
}

export interface ExtractorOutput {
  extraction: Extraction;
  /** Shadow extraction from the rule engine, used by the auditor for cross-checking. */
  rulesExtraction: Extraction;
  engine: Engine;
  model: string | null;
  stripped: string[];
  gazetteerId: string | null;
}

export interface ExtractorDeps {
  config: GeminiConfig;
  fetchImpl?: FetchLike;
  breaker?: CircuitBreaker;
  cache?: LruCache<{ extraction: Extraction; model: string }>;
}

export interface ExtractorBatchResult {
  outputs: Map<string, ExtractorOutput>;
  engine: Engine;
  model: string | null;
  fallbackReason: FallbackReason | null;
  cacheHits: number;
}

/** Per-instance cache of validated model output; key includes prompt version and model list. */
export const sharedExtractionCache = new LruCache<{ extraction: Extraction; model: string }>(500, 60 * 60 * 1000);

function cacheKey(text: string, config: GeminiConfig): string {
  return createHash("sha256")
    .update(`${ACTIVE_EXTRACTOR_PROMPT.version}|${config.models.join(",")}|${text}`)
    .digest("hex");
}

function fromGemini(input: ExtractorInput, extraction: Extraction, model: string): ExtractorOutput {
  const grounded = groundExtraction(extraction, input.text);
  const rules = extractWithRules(input.text);
  const location = grounded.extraction.location;
  return {
    extraction: grounded.extraction,
    rulesExtraction: rules.extraction,
    engine: "gemini",
    model,
    stripped: grounded.stripped,
    gazetteerId: location ? (resolveLocation(location.value)?.id ?? resolveLocation(location.evidence)?.id ?? null) : null,
  };
}

function fromRules(input: ExtractorInput): ExtractorOutput {
  const rules = extractWithRules(input.text);
  const grounded = groundExtraction(rules.extraction, input.text);
  return {
    extraction: grounded.extraction,
    rulesExtraction: rules.extraction,
    engine: "rules",
    model: null,
    stripped: grounded.stripped,
    gazetteerId: grounded.extraction.location ? rules.gazetteerId : null,
  };
}

/** Runs `task` over `items` with at most `limit` in flight, preserving input order in the result. */
export async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length);
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next;
      next += 1;
      const item = items[index];
      if (item !== undefined) results[index] = await task(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

/**
 * Extractor agent. Batches reports to Gemini (structured output + Zod), sends batches in parallel, caches validated results,
 * and falls back per report to the deterministic engine on any failure. Output is always grounded.
 */
export async function extractBatch(inputs: readonly ExtractorInput[], deps: ExtractorDeps): Promise<ExtractorBatchResult> {
  const cache = deps.cache ?? sharedExtractionCache;
  const outputs = new Map<string, ExtractorOutput>();
  let cacheHits = 0;
  let fallbackReason: FallbackReason | null = null;
  let model: string | null = null;

  const pending: ExtractorInput[] = [];
  for (const input of inputs) {
    const cached = deps.config.apiKey && !deps.config.forceRules ? cache.get(cacheKey(input.text, deps.config)) : undefined;
    if (cached) {
      cacheHits += 1;
      model = cached.model;
      outputs.set(input.id, fromGemini(input, cached.extraction, cached.model));
    } else {
      pending.push(input);
    }
  }

  const groups = chunk(pending, GEMINI_BATCH_SIZE);
  const settled = await mapWithConcurrency(groups, GEMINI_CONCURRENCY, async (group) => ({
    group,
    result: await generateStructured({
      config: deps.config,
      systemInstruction: ACTIVE_EXTRACTOR_PROMPT.text,
      userPrompt: buildExtractorUserPrompt(group, randomBytes(8).toString("hex")),
      responseSchema: GEMINI_BATCH_RESPONSE_SCHEMA,
      fetchImpl: deps.fetchImpl,
      breaker: deps.breaker,
    }),
  }));

  for (const { group, result } of settled) {
    if (!result.ok) fallbackReason = result.reason;
    // Validate item by item: one malformed result falls back alone instead of sinking its whole batch.
    const byId = new Map<string, LlmItem>();
    if (result.ok) {
      for (const raw of normalizeLlmBatch(result.data)) {
        const parsed = LlmItemSchema.safeParse(raw);
        if (parsed.success) byId.set(parsed.data.id, parsed.data);
      }
    }
    for (const input of group) {
      const item = byId.get(input.id);
      if (result.ok && item) {
        const { id: _id, ...extraction } = item;
        model = result.model;
        cache.set(cacheKey(input.text, deps.config), { extraction, model: result.model });
        outputs.set(input.id, fromGemini(input, extraction, result.model));
      } else {
        if (result.ok) fallbackReason = "invalid_output";
        outputs.set(input.id, fromRules(input));
      }
    }
  }

  const engine: Engine = [...outputs.values()].some((output) => output.engine === "gemini") ? "gemini" : "rules";
  return { outputs, engine, model: engine === "gemini" ? model : null, fallbackReason, cacheHits };
}
