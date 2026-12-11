export interface GeminiConfig {
  apiKey: string | null;
  models: readonly string[];
  timeoutMs: number;
  forceRules: boolean;
}

/** Fast "lite" models first: triage needs answers in seconds (measured ~2 s per call vs 15-40 s for full Flash). */
export const DEFAULT_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"] as const;
const MODEL_NAME = /^[a-z0-9][a-z0-9.\-]{2,60}$/;

/** Reads server-only configuration. Keys shorter than 20 characters are treated as unset. */
export function readGeminiConfig(env: Readonly<Record<string, string | undefined>> = process.env): GeminiConfig {
  const key = env.GEMINI_API_KEY?.trim() ?? "";
  const models = (env.GEMINI_MODELS ?? "")
    .split(",")
    .map((model) => model.trim())
    .filter((model) => MODEL_NAME.test(model));
  const timeout = Number.parseInt(env.GEMINI_TIMEOUT_MS ?? "", 10);
  return {
    apiKey: key.length >= 20 ? key : null,
    models: models.length > 0 ? models : DEFAULT_MODELS,
    timeoutMs: Number.isFinite(timeout) && timeout >= 1000 && timeout <= 60_000 ? timeout : 12_000,
    forceRules: env.FORCE_RULES_ENGINE === "true",
  };
}
