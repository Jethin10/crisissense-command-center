"use client";

import { useId, type KeyboardEvent } from "react";
import type { Incident, ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { summarizeReasons } from "@/lib/pipeline/prioritizer";
import { useLocale } from "../common/LocaleProvider";
import { PriorityBadge } from "../common/PriorityBadge";
import { ReportDetails } from "./ReportDetails";
import { ReviewActions } from "./ReviewActions";

export interface ReviewHandlers {
  onConfirm: (id: string) => void;
  onEdit: (id: string) => void;
  onReject: (id: string) => void;
  onRestore: (id: string) => void;
}

interface IncidentCardProps extends ReviewHandlers {
  incident: Incident;
  reports: ReadonlyMap<string, TriagedReport>;
  reviews: Readonly<Record<string, ReviewRecord>>;
}

export function IncidentCard({ incident, reports, reviews, onConfirm, onEdit, onReject, onRestore }: IncidentCardProps) {
  const { t } = useLocale();
  const id = useId();
  const primary = reports.get(incident.primaryReportId);
  if (!primary) return null;
  const review = reviews[primary.id];
  const status = review?.status ?? "pending";
  const title = `${incident.hazard === "unknown" ? t("unknown") : incident.hazard.replace(/_/g, " ")} · ${incident.locationLabel ?? `${t("location")}: ${t("unknown")}`}`;
  const duplicates = incident.reportIds.filter((reportId) => reportId !== primary.id);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "c" && status !== "confirmed") onConfirm(primary.id);
    else if (key === "e") onEdit(primary.id);
    else if (key === "r") onReject(primary.id);
  };

  return (
    <article
      className={`card card-${incident.priority.level}${primary.needsVerification && status === "pending" ? " card-verify" : ""}`}
      aria-labelledby={`${id}-title`}
      onKeyDown={onKeyDown}
    >
      <header className="card-header">
        <PriorityBadge level={incident.priority.level} score={incident.priority.score} />
        <h3 id={`${id}-title`}>{title}</h3>
        {status === "confirmed" ? <span className="tag tag-ok">{t("verified")}</span> : null}
        {status === "edited" ? <span className="tag tag-ok">{t("edited")}</span> : null}
        {primary.needsVerification && status === "pending" ? <span className="tag tag-warn">{t("needsVerification")}</span> : null}
        {duplicates.length > 0 ? <span className="tag">{t("mergedReports", { count: incident.reportIds.length })}</span> : null}
      </header>

      <p className="reason">
        <strong>{t("why")}:</strong> {summarizeReasons(incident.priority)}
      </p>
      {primary.needsVerification && status === "pending" ? (
        <ul className="verify-reasons" aria-label={t("needsVerification")}>
          {primary.verificationReasons.map((reason) => (
            <li key={reason.code}>{reason.detail}</li>
          ))}
        </ul>
      ) : null}

      <ReportDetails report={primary} review={review} />

      {incident.mergeReason ? (
        <details className="merged">
          <summary>{incident.mergeReason}</summary>
          <ul>
            {duplicates.map((reportId) => (
              <li key={reportId}>{reports.get(reportId)?.maskedText}</li>
            ))}
          </ul>
        </details>
      ) : null}

      <ReviewActions
        status={status}
        subject={title}
        onConfirm={() => onConfirm(primary.id)}
        onEdit={() => onEdit(primary.id)}
        onReject={() => onReject(primary.id)}
        onRestore={() => onRestore(primary.id)}
      />
    </article>
  );
}
