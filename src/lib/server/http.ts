import { NextResponse } from "next/server";

export const NO_STORE = { "Cache-Control": "no-store" } as const;

export interface ApiError {
  error: { code: string; message: string };
}

export function apiError(status: number, code: string, message: string, headers: Record<string, string> = {}): NextResponse<ApiError> {
  return NextResponse.json({ error: { code, message } }, { status, headers: { ...NO_STORE, ...headers } });
}

/** Best-effort client identifier for rate limiting (first hop of x-forwarded-for). */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "anonymous";
}

export const MAX_BODY_BYTES = 100_000;

/** Reads a JSON body with content-type and size guards. Returns null + error response on failure. */
export async function readJsonBody(request: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse<ApiError> }> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return { ok: false, response: apiError(415, "unsupported_media_type", "Content-Type must be application/json") };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { ok: false, response: apiError(413, "payload_too_large", "Request body is too large") };
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return { ok: false, response: apiError(413, "payload_too_large", "Request body is too large") };
  try {
    return { ok: true, body: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, response: apiError(400, "invalid_json", "Body is not valid JSON") };
  }
}
