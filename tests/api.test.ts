// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET as evalGet } from "@/app/api/eval/route";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as triagePost } from "@/app/api/triage/route";
import { RateLimiter } from "@/lib/security/rateLimit";
import { clientKey, isSameOrigin } from "@/lib/server/http";
import { buildCsp, config as middlewareConfig, middleware } from "@/middleware";

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/triage", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 200)}`, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/triage", () => {
  it("triages a bulk batch and never echoes raw PII", async () => {
    const response = await triagePost(post({ channel: "bulk", messages: [{ text: "Sutahata 5 log phase hue hain 9876543210" }, { text: "lol 😂😂" }] }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as { reports: Array<{ maskedText: string }>; meta: { engine: string } };
    expect(body.reports).toHaveLength(2);
    expect(JSON.stringify(body)).not.toContain("9876543210");
    expect(body.meta.engine).toBe("rules");
  });
  it("rejects bad content type, malformed JSON, schema violations and oversized bodies", async () => {
    expect((await triagePost(post("x", { "content-type": "text/plain" }))).status).toBe(415);
    expect((await triagePost(post("{not json"))).status).toBe(400);
    const invalid = await triagePost(post({ messages: [] }));
    expect(invalid.status).toBe(400);
    expect(((await invalid.json()) as { error: { code: string } }).error.code).toBe("invalid_request");
    expect((await triagePost(post({ messages: Array.from({ length: 51 }, () => ({ text: "a" })) }))).status).toBe(400);
    expect((await triagePost(post({ messages: [{ text: "x".repeat(120_000) }] }))).status).toBe(413);
  });
  it("rate limits a single client", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 32; i += 1) statuses.push((await triagePost(post({ messages: [{ text: "flood" }] }, { "x-forwarded-for": "203.0.113.7" }))).status);
    expect(statuses).toContain(429);
  });
  it("blocks cross-origin POSTs while allowing same-origin requests", async () => {
    const blocked = await triagePost(post({ messages: [{ text: "flood" }] }, { origin: "https://evil.example", host: "crisissense.vercel.app" }));
    expect(blocked.status).toBe(403);
    const allowed = await triagePost(post({ messages: [{ text: "flood" }] }, { origin: "https://crisissense.vercel.app", host: "crisissense.vercel.app" }));
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("x-ratelimit-limit")).toBe("30");
  });
  it("enforces UTF-8 byte limits on multibyte scripts and prefers platform IP headers", async () => {
    // 40,000 Bengali chars = 120,000 UTF-8 bytes (> 100 KB) even though string.length is 40,000.
    const multibyte = await triagePost(post({ messages: [{ text: "ব".repeat(40_000) }] }));
    expect(multibyte.status).toBe(413);
    expect(clientKey(new Request("http://localhost", { headers: { "x-forwarded-for": "1.1.1.1", "x-real-ip": "2.2.2.2" } }))).toBe("2.2.2.2");
    expect(isSameOrigin(new Request("http://localhost", { headers: { origin: "not a url", host: "localhost" } }))).toBe(false);
    const bounded = new RateLimiter(2, 60_000, () => 1000, 2);
    expect(bounded.check("a").allowed).toBe(true);
    expect(bounded.check("b").allowed).toBe(true);
    expect(bounded.check("c").allowed).toBe(true);
  });
});

describe("GET /api/eval and /api/health", () => {
  it("serves cached trust metrics for both splits and validates the split", async () => {
    const response = await evalGet(new Request("http://localhost/api/eval?split=dev"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("s-maxage");
    expect(((await response.json()) as { split: string }).split).toBe("dev");
    expect((await evalGet(new Request("http://localhost/api/eval"))).status).toBe(200);
    expect((await evalGet(new Request("http://localhost/api/eval?split=prod"))).status).toBe(400);
  });
  it("reports the active engine without leaking secrets", async () => {
    const body = (await healthGet().json()) as Record<string, unknown>;
    expect(body).toMatchObject({ status: "ok", engine: "rules", reason: "not_configured" });
    expect(JSON.stringify(body)).not.toMatch(/key/i);
  });
});

describe("middleware CSP", () => {
  it("sets a fresh nonce-based CSP on every response and forwards the nonce", () => {
    const first = middleware(new NextRequest("http://localhost/"));
    const second = middleware(new NextRequest("http://localhost/"));
    const csp = first.headers.get("content-security-policy") ?? "";
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]{24}' 'strict-dynamic'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toBe(second.headers.get("content-security-policy"));
    expect(first.headers.get("x-middleware-request-x-nonce")).toBeTruthy();
    expect(middlewareConfig.matcher[0]?.source).toContain("_next/static");
  });
  it("only allows eval in development", () => {
    expect(buildCsp("n", true)).toContain("'unsafe-eval'");
    expect(buildCsp("n", false)).not.toContain("unsafe-eval");
  });
});
