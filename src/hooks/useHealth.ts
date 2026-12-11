"use client";

import { useEffect, useState } from "react";

export interface HealthState {
  engine: "gemini" | "rules" | "unknown";
  reason: string | null;
}

/** Fetches /api/health once so the header can show which engine is live. */
export function useHealth(): HealthState {
  const [health, setHealth] = useState<HealthState>({ engine: "unknown", reason: null });
  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((response) => (response.ok ? (response.json() as Promise<{ engine: "gemini" | "rules"; reason: string | null }>) : null))
      .then((body) => {
        if (active && body) setHealth({ engine: body.engine, reason: body.reason });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return health;
}
