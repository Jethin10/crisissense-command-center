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
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      throw new ApiRequestError(body?.error?.message ?? `HTTP ${response.status}`, response.status);
    }
    return (await response.json()) as TriageResponse;
  } catch (error: unknown) {
    if (error instanceof ApiRequestError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw new ApiRequestError("timed out", 0);
    throw new ApiRequestError("network error", 0);
  } finally {
    clearTimeout(timer);
  }
}
