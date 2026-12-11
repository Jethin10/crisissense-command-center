import type { Incident, ResourcePlan, ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { auditQueue, type QueueAuditResult } from "./auditor";
import { dedupe } from "./deduper";
import { planResources } from "./planner";

export interface QueueView {
  incidents: Incident[];
  plan: ResourcePlan;
  audit: QueueAuditResult;
}

/** Queue-level agents: Deduper -> Planner -> Auditor. Pure, so it runs identically on server and client. */
export function buildQueue(reports: readonly TriagedReport[], reviews: Readonly<Record<string, ReviewRecord>> = {}): QueueView {
  const incidents = dedupe(reports, reviews);
  const plan = planResources(incidents);
  const rejected = new Set(
    Object.entries(reviews)
      .filter(([, review]) => review.status === "rejected")
      .map(([id]) => id),
  );
  const audit = auditQueue(incidents, plan, new Map(reports.map((report) => [report.id, report])), rejected);
  return { incidents, plan, audit };
}
