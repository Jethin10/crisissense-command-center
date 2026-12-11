import type { Channel } from "@/lib/domain/schema";
import type { TriageResponse } from "@/lib/domain/types";

export interface OutgoingMessage {
  text: string;
  receivedAt?: string;
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readErrorMessage(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.error)) return null;
  return typeof body.error.message === "string" ? body.error.message : null;
}

function isTriageResponse(body: unknown): body is TriageResponse {
  return isRecord(body) && Array.isArray(body.reports) && isRecord(body.meta);
}

/** POSTs messages to the triage API with a client-side timeout. */
export async function postTriage(messages: readonly OutgoingMessage[], channel: Channel, timeoutMs = 30_000): Promise<TriageResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/triage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ channel, messages }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      throw new ApiRequestError(readErrorMessage(body) ?? `HTTP ${response.status}`, response.status);
    }
    const payload: unknown = await response.json();
    if (!isTriageResponse(payload)) throw new ApiRequestError("invalid response payload", response.status);
    return payload;
  } catch (error: unknown) {
    if (error instanceof ApiRequestError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new ApiRequestError("timed out", 0);
    throw new ApiRequestError("network error", 0);
  } finally {
    clearTimeout(timer);
  }
}
