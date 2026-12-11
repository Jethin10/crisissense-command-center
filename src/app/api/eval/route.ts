import { NextResponse } from "next/server";
import { runEvaluation } from "@/lib/eval/runEval";
import type { EvalReport, Split } from "@/lib/eval/types";
import { RateLimiter } from "@/lib/security/rateLimit";
import { apiError, clientKey } from "@/lib/server/http";

export const runtime = "nodejs";

const limiter = new RateLimiter(60, 60_000);
const memo = new Map<Split, Promise<EvalReport>>();

/**
 * GET /api/eval?split=heldout|dev - live trust metrics. Runs the real pipeline on the labelled set
 * with the deterministic engine (reproducible, no API quota). Memoised per server instance.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const decision = limiter.check(clientKey(request));
  if (!decision.allowed) {
    return apiError(429, "rate_limited", "Too many requests, slow down", { "Retry-After": String(decision.retryAfterSeconds) });
  }
  const split = new URL(request.url).searchParams.get("split") ?? "heldout";
  if (split !== "heldout" && split !== "dev") return apiError(400, "invalid_split", "split must be 'dev' or 'heldout'");
  let pending = memo.get(split);
  if (!pending) {
    pending = runEvaluation(split, { config: { apiKey: null, models: [], timeoutMs: 1000, forceRules: true } });
    memo.set(split, pending);
  }
  try {
    const report = await pending;
    return NextResponse.json(report, {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
        "X-RateLimit-Limit": String(decision.limit),
        "X-RateLimit-Remaining": String(decision.remaining),
      },
    });
  } catch {
    memo.delete(split);
    return apiError(500, "eval_failed", "Evaluation could not be computed");
  }
}
