import type { FallbackReason } from "@/lib/domain/types";
import { CircuitBreaker } from "./circuitBreaker";
import type { GeminiConfig } from "./config";

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type GeminiResult = { ok: true; data: unknown; model: string } | { ok: false; reason: FallbackReason; detail: string };

interface GeminiRequest {
  config: GeminiConfig;
  systemInstruction: string;
  userPrompt: string;
  responseSchema: unknown;
  fetchImpl?: FetchLike;
  breaker?: CircuitBreaker;
}

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

/** Process-wide breaker shared by all requests on this server instance. */
export const sharedBreaker = new CircuitBreaker();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.candidates)) return null;
  const first: unknown = payload.candidates[0];
  if (!isRecord(first) || !isRecord(first.content) || !Array.isArray(first.content.parts)) return null;
  const text = first.content.parts.map((part: unknown) => (isRecord(part) && typeof part.text === "string" ? part.text : "")).join("");
  return text || null;
}

async function callModel(model: string, request: GeminiRequest, fetchImpl: FetchLike): Promise<GeminiResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), request.config.timeoutMs);
  try {
    const response = await fetchImpl(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": request.config.apiKey ?? "" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: request.systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: request.userPrompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: request.responseSchema,
          maxOutputTokens: 8192,
        },
      }),
    });
    if (response.status === 429) return { ok: false, reason: "rate_limited", detail: `${model}: quota or rate limit (HTTP 429)` };
    if (!response.ok) return { ok: false, reason: "api_error", detail: `${model}: HTTP ${response.status}` };
    const text = readText(await response.json());
    if (!text) return { ok: false, reason: "invalid_output", detail: `${model}: empty response` };
    return { ok: true, data: JSON.parse(text) as unknown, model };
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, reason: "timeout", detail: `${model}: timed out` };
    if (error instanceof SyntaxError) return { ok: false, reason: "invalid_output", detail: `${model}: malformed JSON` };
    return { ok: false, reason: "api_error", detail: `${model}: network error` };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls Gemini with structured JSON output, walking the model cascade on failure.
 * Never throws: every failure mode is reported as a typed fallback reason.
 */
export async function generateStructured(request: GeminiRequest): Promise<GeminiResult> {
  const { config } = request;
  const breaker = request.breaker ?? sharedBreaker;
  if (config.forceRules) return { ok: false, reason: "forced", detail: "FORCE_RULES_ENGINE=true" };
  if (!config.apiKey) return { ok: false, reason: "not_configured", detail: "GEMINI_API_KEY not set" };
  if (!breaker.canRequest()) return { ok: false, reason: "circuit_open", detail: "circuit breaker open" };

  const fetchImpl = request.fetchImpl ?? ((input, init) => fetch(input, init));
  let last: GeminiResult = { ok: false, reason: "api_error", detail: "no models configured" };
  for (const model of config.models) {
    last = await callModel(model, request, fetchImpl);
    if (last.ok) {
      breaker.recordSuccess();
      return last;
    }
  }
  breaker.recordFailure();
  return last;
}
