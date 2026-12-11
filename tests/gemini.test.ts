import { describe, expect, it, vi } from "vitest";
import { LruCache } from "@/lib/ai/cache";
import { CircuitBreaker } from "@/lib/ai/circuitBreaker";
import { DEFAULT_MODELS, readGeminiConfig, type GeminiConfig } from "@/lib/ai/config";
import { generateStructured, type FetchLike } from "@/lib/ai/gemini";

const KEY = "test-key-0123456789abcdef";
const config: GeminiConfig = { apiKey: KEY, models: ["model-a", "model-b"], timeoutMs: 1000, forceRules: false };

function geminiResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }), { status });
}

const request = (fetchImpl: FetchLike, overrides: Partial<GeminiConfig> = {}, breaker = new CircuitBreaker()) =>
  generateStructured({ config: { ...config, ...overrides }, systemInstruction: "s", userPrompt: "u", responseSchema: {}, fetchImpl, breaker });

describe("readGeminiConfig", () => {
  it("treats short or missing keys as unset and applies defaults", () => {
    expect(readGeminiConfig({ GEMINI_API_KEY: "short" })).toEqual({ apiKey: null, models: DEFAULT_MODELS, timeoutMs: 12_000, forceRules: false });
  });
  it("parses model cascade, timeout and drill mode, rejecting junk model names", () => {
    const parsed = readGeminiConfig({ GEMINI_API_KEY: KEY, GEMINI_MODELS: "m-1, bad name!,m-2", GEMINI_TIMEOUT_MS: "5000", FORCE_RULES_ENGINE: "true" });
    expect(parsed).toEqual({ apiKey: KEY, models: ["m-1", "m-2"], timeoutMs: 5000, forceRules: true });
  });
});

describe("generateStructured", () => {
  it("returns parsed JSON and sends the key only in a header", async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => geminiResponse({ ok: 1 }));
    await expect(request(fetchImpl)).resolves.toEqual({ ok: true, data: { ok: 1 }, model: "model-a" });
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).not.toContain(KEY);
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    expect(JSON.parse(String(init?.body)).generationConfig).toMatchObject({ temperature: 0, responseMimeType: "application/json" });
  });
  it("falls through the model cascade on HTTP errors", async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(geminiResponse({ ok: 2 }));
    await expect(request(fetchImpl)).resolves.toMatchObject({ ok: true, model: "model-b" });
  });
  it("reports typed failure reasons", async () => {
    await expect(request(vi.fn<FetchLike>(async () => new Response("", { status: 500 })))).resolves.toMatchObject({ ok: false, reason: "api_error" });
    await expect(request(vi.fn<FetchLike>(async () => new Response("", { status: 429 })))).resolves.toMatchObject({ ok: false, reason: "rate_limited" });
    await expect(request(vi.fn<FetchLike>(async () => new Response(JSON.stringify({ candidates: [] }))))).resolves.toMatchObject({ reason: "invalid_output" });
    await expect(
      request(vi.fn<FetchLike>(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "{oops" }] } }] })))),
    ).resolves.toMatchObject({ reason: "invalid_output" });
    await expect(request(vi.fn<FetchLike>(async () => Promise.reject(new TypeError("offline"))))).resolves.toMatchObject({ reason: "api_error" });
    await expect(request(vi.fn<FetchLike>(), { apiKey: null })).resolves.toMatchObject({ reason: "not_configured" });
    await expect(request(vi.fn<FetchLike>(), { forceRules: true })).resolves.toMatchObject({ reason: "forced" });
  });
  it("times out slow calls via AbortController", async () => {
    const hanging: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
      });
    await expect(request(hanging, { timeoutMs: 1000, models: ["m"] })).resolves.toMatchObject({ ok: false, reason: "timeout" });
  });
  it("opens the circuit after repeated failures and skips the network while open", async () => {
    let now = 0;
    const breaker = new CircuitBreaker(2, 60_000, () => now);
    const failing = vi.fn<FetchLike>(async () => new Response("", { status: 500 }));
    await request(failing, { models: ["m"] }, breaker);
    await request(failing, { models: ["m"] }, breaker);
    expect(breaker.isOpen).toBe(true);
    await expect(request(failing, { models: ["m"] }, breaker)).resolves.toMatchObject({ reason: "circuit_open" });
    expect(failing).toHaveBeenCalledTimes(2);
    now = 60_000;
    expect(breaker.canRequest()).toBe(true);
  });
});

describe("LruCache", () => {
  it("evicts least recently used entries and expires by TTL", () => {
    let now = 0;
    const cache = new LruCache<number>(2, 100, () => now);
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.get("a")).toBe(1);
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.size).toBe(2);
    now = 100;
    expect(cache.get("a")).toBeUndefined();
  });
});

describe("normalizeLlmItem / normalizeLlmBatch", () => {
  it("maps empty placeholders to null without inventing anything", async () => {
    const { normalizeLlmItem } = await import("@/lib/ai/normalize");
    const out = normalizeLlmItem({
      id: "r1",
      location: { value: "", evidence: "" },
      peopleCount: { value: 0, evidence: "" },
      injuries: { status: "reported", count: 0, evidence: "" },
      resourcesNeeded: [
        { type: "food", evidence: "" },
        { type: "ambulance", evidence: "send ambulance" },
      ],
      lifeThreatEvidence: ["", "trapped"],
      confidence: 1.4,
    });
    expect(out).toMatchObject({
      location: null,
      peopleCount: null,
      injuries: { status: "unknown", count: null, evidence: null },
      resourcesNeeded: [{ type: "ambulance", evidence: "send ambulance" }],
      lifeThreatEvidence: ["trapped"],
      confidence: 1,
    });
  });
  it("keeps real values and passes non-objects through for Zod to reject", async () => {
    const { normalizeLlmBatch, normalizeLlmItem } = await import("@/lib/ai/normalize");
    const real = {
      location: { value: "Haldia", evidence: "Haldia" },
      peopleCount: { value: 3, evidence: "3 log" },
      injuries: { status: "reported", count: 2, evidence: "2 ghayal" },
    };
    expect(normalizeLlmItem(real)).toMatchObject(real);
    expect(normalizeLlmItem("junk")).toBe("junk");
    expect(normalizeLlmItem({ location: undefined, injuries: "x" })).toMatchObject({ location: null, injuries: "x" });
    expect(normalizeLlmBatch({ results: [{ id: "a" }] })).toHaveLength(1);
    expect(normalizeLlmBatch(null)).toEqual([]);
    expect(normalizeLlmBatch({ results: "nope" })).toEqual([]);
  });
});
