import { NextResponse } from "next/server";

export const NO_STORE = { "Cache-Control": "no-store" } as const;

export interface ApiError {
  error: { code: string; message: string };
}

export function apiError(status: number, code: string, message: string, headers: Record<string, string> = {}): NextResponse<ApiError> {
  return NextResponse.json({ error: { code, message } }, { status, headers: { ...NO_STORE, ...headers } });
}

/**
 * Best-effort client identifier for rate limiting.
 * Prefers platform-injected headers (`x-vercel-forwarded-for`, `x-real-ip`) over `x-forwarded-for`
 * so clients cannot easily spoof a fresh IP on every request.
 */
export function clientKey(request: Request): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return vercelIp || realIp || forwarded || "anonymous";
}

/**
 * Same-origin guard for browser POST requests. Requests without an `Origin` header (e.g. server-to-server
 * or CLI clients) are allowed; when `Origin` is present, its host must match the request host.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const expectedHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!expectedHost) return true;
  try {
    return new URL(origin).host.toLowerCase() === expectedHost.split(",")[0]?.trim().toLowerCase();
  } catch {
    return false;
  }
}

export const MAX_BODY_BYTES = 100_000;

/** Reads a JSON body with content-type and UTF-8 byte-size guards. Returns an error response on failure. */
export async function readJsonBody(request: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse<ApiError> }> {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return { ok: false, response: apiError(415, "unsupported_media_type", "Content-Type must be application/json") };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return { ok: false, response: apiError(413, "payload_too_large", "Request body is too large") };
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return { ok: false, response: apiError(413, "payload_too_large", "Request body is too large") };
  }
  try {
    return { ok: true, body: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, response: apiError(400, "invalid_json", "Body is not valid JSON") };
  }
}
