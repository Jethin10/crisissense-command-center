"use client";

import { useEffect, useState } from "react";

export interface HealthState {
  engine: "gemini" | "rules" | "unknown";
  reason: string | null;
}

function isHealthPayload(value: unknown): value is { engine: "gemini" | "rules"; reason: string | null } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const engine = "engine" in value ? value.engine : undefined;
  const reason = "reason" in value ? value.reason : undefined;
  return (engine === "gemini" || engine === "rules") && (typeof reason === "string" || reason === null);
}

/** Fetches /api/health once so the header can show which engine is live. */
export function useHealth(): HealthState {
  const [health, setHealth] = useState<HealthState>({ engine: "unknown", reason: null });
  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((response): Promise<unknown> => (response.ok ? response.json() : Promise.resolve(null)))
      .then((body) => {
        if (active && isHealthPayload(body)) setHealth({ engine: body.engine, reason: body.reason });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return health;
}
