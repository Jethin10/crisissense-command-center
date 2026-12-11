import type { OperatorEdit } from "@/lib/domain/schema";
import type { AuditLogEntry, ReviewRecord, TriagedReport, TriageMeta, TriageResponse } from "@/lib/domain/types";

export const MAX_QUEUE_REPORTS = 500;
const MAX_LOG_ENTRIES = 300;

export interface QueueState {
  reports: TriagedReport[];
  reviews: Record<string, ReviewRecord>;
  log: AuditLogEntry[];
  lastMeta: TriageMeta | null;
}

export type QueueAction =
  | { type: "ingest"; response: TriageResponse; at: string }
  | { type: "confirm"; id: string; at: string }
  | { type: "edit"; id: string; edit: OperatorEdit; at: string }
  | { type: "reject"; id: string; at: string }
  | { type: "restore"; id: string; at: string }
  | { type: "clear" }
  | { type: "hydrate"; state: QueueState };

export const INITIAL_QUEUE: QueueState = { reports: [], reviews: {}, log: [], lastMeta: null };

function entry(action: AuditLogEntry["action"], reportId: string, at: string, detail: string, actor: AuditLogEntry["actor"] = "operator"): AuditLogEntry {
  return { id: `${action}-${reportId}-${at}`, at, actor, action, reportId, detail };
}

function describeEdit(report: TriagedReport | undefined, edit: OperatorEdit): string {
  const before = report ? `${report.extraction.location?.value ?? "unknown"} / ${report.extraction.peopleCount?.value ?? "?"} / ${report.priority.level}` : "?";
  const after = `${edit.location ?? "unknown"} / ${edit.peopleCount ?? "?"} / ${edit.priority}`;
  return `location/people/priority: ${before} -> ${after}${edit.note ? ` · note: ${edit.note}` : ""}`;
}

function withLog(state: QueueState, item: AuditLogEntry): AuditLogEntry[] {
  return [item, ...state.log].slice(0, MAX_LOG_ENTRIES);
}

/** Pure state machine for the operator queue. Every human decision is appended to the audit log. */
export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case "ingest": {
      const known = new Set(state.reports.map((report) => report.id));
      const fresh = action.response.reports.filter((report) => !known.has(report.id));
      const logged = fresh.map((report) =>
        entry(
          "ingested",
          report.id,
          action.at,
          `${report.engine} · ${report.priority.level}${report.needsVerification ? " · needs verification" : ""}`,
          "system",
        ),
      );
      return {
        ...state,
        reports: [...fresh, ...state.reports].slice(0, MAX_QUEUE_REPORTS),
        log: [...logged, ...state.log].slice(0, MAX_LOG_ENTRIES),
        lastMeta: action.response.meta,
      };
    }
    case "confirm":
      return {
        ...state,
        reviews: { ...state.reviews, [action.id]: { status: "confirmed", edit: state.reviews[action.id]?.edit ?? null, updatedAt: action.at } },
        log: withLog(state, entry("confirmed", action.id, action.at, "AI extraction confirmed by operator")),
      };
    case "edit": {
      const report = state.reports.find((item) => item.id === action.id);
      return {
        ...state,
        reviews: { ...state.reviews, [action.id]: { status: "edited", edit: action.edit, updatedAt: action.at } },
        log: withLog(state, entry("edited", action.id, action.at, describeEdit(report, action.edit))),
      };
    }
    case "reject":
      return {
        ...state,
        reviews: { ...state.reviews, [action.id]: { status: "rejected", edit: null, updatedAt: action.at } },
        log: withLog(state, entry("rejected", action.id, action.at, "Rejected by operator (prank, duplicate or invalid)")),
      };
    case "restore": {
      const { [action.id]: _removed, ...reviews } = state.reviews;
      return { ...state, reviews, log: withLog(state, entry("restored", action.id, action.at, "Returned to pending review")) };
    }
    case "clear":
      return INITIAL_QUEUE;
    case "hydrate":
      return action.state;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Shape check for persisted state (localStorage is untrusted input too). */
export function isQueueState(value: unknown): value is QueueState {
  if (!isPlainObject(value)) return false;
  if (!Array.isArray(value.reports) || !Array.isArray(value.log) || !isPlainObject(value.reviews)) return false;
  return (
    value.reports.every((item) => isPlainObject(item) && typeof item.id === "string" && typeof item.maskedText === "string") &&
    value.log.every((item) => isPlainObject(item) && typeof item.id === "string" && typeof item.action === "string")
  );
}
