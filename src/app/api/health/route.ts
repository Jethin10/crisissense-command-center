import { NextResponse } from "next/server";
import { readGeminiConfig } from "@/lib/ai/config";
import { sharedBreaker } from "@/lib/ai/gemini";
import { activeVersions } from "@/lib/prompts/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface HealthResponse {
  status: "ok";
  engine: "gemini" | "rules";
  reason: string | null;
  models: readonly string[];
  promptVersions: Record<string, string>;
}

/** GET /api/health - which engine will serve the next request. Never reveals the key. */
export function GET(): NextResponse<HealthResponse> {
  const config = readGeminiConfig();
  const reason = config.forceRules ? "forced" : !config.apiKey ? "not_configured" : sharedBreaker.isOpen ? "circuit_open" : null;
  return NextResponse.json(
    { status: "ok", engine: reason ? "rules" : "gemini", reason, models: config.models, promptVersions: activeVersions() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
