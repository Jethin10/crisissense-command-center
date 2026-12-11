import { NextResponse } from "next/server";
import { runEvaluation } from "@/lib/eval/runEval";
import type { EvalReport, Split } from "@/lib/eval/types";
import { apiError } from "@/lib/server/http";

export const runtime = "nodejs";

const memo = new Map<Split, Promise<EvalReport>>();

/**
 * GET /api/eval?split=heldout|dev - live trust metrics. Runs the real pipeline on the labelled set
 * with the deterministic engine (reproducible, no API quota). Memoised per server instance.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const split = new URL(request.url).searchParams.get("split") ?? "heldout";
  if (split !== "heldout" && split !== "dev") return apiError(400, "invalid_split", "split must be 'dev' or 'heldout'");
  let pending = memo.get(split);
  if (!pending) {
    pending = runEvaluation(split, { config: { apiKey: null, models: [], timeoutMs: 1000, forceRules: true } });
    memo.set(split, pending);
  }
  const report = await pending;
  return NextResponse.json(report, { headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" } });
}
