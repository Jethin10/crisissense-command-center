"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { postTriage, type OutgoingMessage } from "@/lib/client/api";
import { INITIAL_QUEUE, isQueueState, queueReducer, type QueueState } from "@/lib/client/queueReducer";
import { readStorage, removeStorage, writeStorage } from "@/lib/client/storage";
import type { Channel, OperatorEdit } from "@/lib/domain/schema";
import { buildQueue, type QueueView } from "@/lib/pipeline/queue";

const STORAGE_KEY = "crisissense.queue.v1";

export interface SubmitSummary {
  reports: number;
  verify: number;
}

export type RequestStatus = { state: "idle" } | { state: "loading" } | { state: "error"; message: string };

export interface TriageQueue {
  state: QueueState;
  view: QueueView;
  status: RequestStatus;
  /** Resolves to a small summary on success (for the toast), or null on failure. */
  submit: (messages: readonly OutgoingMessage[], channel: Channel) => Promise<SubmitSummary | null>;
  confirm: (id: string) => void;
  edit: (id: string, edit: OperatorEdit) => void;
  reject: (id: string) => void;
  restore: (id: string) => void;
  clear: () => void;
}

/**
 * Owns the operator queue: calls the per-report pipeline on the server, then runs the queue-level
 * agents (deduper, planner, auditor) locally on every change. Only PII-masked data is persisted.
 */
export function useTriageQueue(): TriageQueue {
  const [state, dispatch] = useReducer(queueReducer, INITIAL_QUEUE);
  const [status, setStatus] = useState<RequestStatus>({ state: "idle" });
  const hydrated = useRef(false);

  useEffect(() => {
    const saved = readStorage(STORAGE_KEY, isQueueState);
    if (saved) dispatch({ type: "hydrate", state: saved });
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (hydrated.current) writeStorage(STORAGE_KEY, state);
  }, [state]);

  const view = useMemo(() => buildQueue(state.reports, state.reviews), [state.reports, state.reviews]);

  const submit = useCallback(async (messages: readonly OutgoingMessage[], channel: Channel): Promise<SubmitSummary | null> => {
    if (messages.length === 0) return null;
    setStatus({ state: "loading" });
    try {
      const response = await postTriage(messages, channel);
      dispatch({ type: "ingest", response, at: new Date().toISOString() });
      setStatus({ state: "idle" });
      return { reports: response.reports.length, verify: response.reports.filter((report) => report.needsVerification).length };
    } catch (error: unknown) {
      setStatus({ state: "error", message: error instanceof Error ? error.message : "unknown error" });
      return null;
    }
  }, []);

  const now = (): string => new Date().toISOString();
  const confirm = useCallback((id: string) => dispatch({ type: "confirm", id, at: now() }), []);
  const edit = useCallback((id: string, value: OperatorEdit) => dispatch({ type: "edit", id, edit: value, at: now() }), []);
  const reject = useCallback((id: string) => dispatch({ type: "reject", id, at: now() }), []);
  const restore = useCallback((id: string) => dispatch({ type: "restore", id, at: now() }), []);
  const clear = useCallback(() => {
    removeStorage(STORAGE_KEY);
    dispatch({ type: "clear" });
  }, []);

  return { state, view, status, submit, confirm, edit, reject, restore, clear };
}
