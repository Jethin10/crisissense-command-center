import { NextResponse } from "next/server";
import { readGeminiConfig } from "@/lib/ai/config";
import { TriageRequestSchema } from "@/lib/domain/schema";
import type { TriageResponse } from "@/lib/domain/types";
import { triageMessages } from "@/lib/pipeline/orchestrator";
import { RateLimiter } from "@/lib/security/rateLimit";
import { apiError, clientKey, isSameOrigin, NO_STORE, readJsonBody } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Upper bound for a 50-message batch: parallel Gemini chunks plus cascade, then rule-engine fallback. */
export const maxDuration = 60;

const limiter = new RateLimiter(30, 60_000);

/** POST /api/triage - runs the per-report agents on 1-50 citizen messages. */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return apiError(403, "forbidden_origin", "Cross-origin requests are not allowed");
  }
  const decision = limiter.check(clientKey(request));
  if (!decision.allowed) {
    return apiError(429, "rate_limited", "Too many requests, slow down", {
      "Retry-After": String(decision.retryAfterSeconds),
      "X-RateLimit-Limit": String(decision.limit),
      "X-RateLimit-Remaining": "0",
    });
  }
  const body = await readJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = TriageRequestSchema.safeParse(body.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return apiError(400, "invalid_request", issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request");
  }

  try {
    const result: TriageResponse = await triageMessages(parsed.data.messages, parsed.data.channel, { config: readGeminiConfig() });
    return NextResponse.json(result, {
      headers: {
        ...NO_STORE,
        "X-RateLimit-Limit": String(decision.limit),
        "X-RateLimit-Remaining": String(decision.remaining),
      },
    });
  } catch {
    return apiError(500, "internal_error", "Triage failed unexpectedly");
  }
}
