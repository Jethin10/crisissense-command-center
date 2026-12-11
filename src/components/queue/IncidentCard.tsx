"use client";

import { BadgeCheck, GitMerge, ShieldAlert, UserPen } from "lucide-react";
import { useId, type KeyboardEvent } from "react";
import type { Incident, ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { summarizeReasons } from "@/lib/pipeline/prioritizer";
import { useLocale } from "../common/LocaleProvider";
import { PriorityBadge } from "../common/PriorityBadge";
import { HAZARD_ICON, humanize } from "../common/icons";
import { EvidenceText } from "./EvidenceText";
import { FactChips } from "./FactChips";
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

const TIME = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

/** Maps detected report language to a BCP-47 `lang` tag for screen-reader pronunciation (WCAG 3.1.2). */
function sourceLang(language: TriagedReport["extraction"]["language"]): string | undefined {
  if (language === "hindi") return "hi";
  if (language === "bengali") return "bn";
  if (language === "english") return "en";
  return undefined;
}

export function IncidentCard({ incident, reports, reviews, onConfirm, onEdit, onReject, onRestore }: IncidentCardProps) {
  const { t } = useLocale();
  const id = useId();
  const primary = reports.get(incident.primaryReportId);
  if (!primary) return null;
  const review = reviews[primary.id];
  const status = review?.status ?? "pending";
  const awaiting = primary.needsVerification && status === "pending";
  const HazardIcon = HAZARD_ICON[incident.hazard];
  const hazardLabel = incident.hazard === "unknown" ? t("report") : humanize(incident.hazard);
  const title = `${hazardLabel} · ${incident.locationLabel ?? `${t("location")}: ${t("unknown")}`}`;
  const duplicates = incident.reportIds.filter((reportId) => reportId !== primary.id);
  const edit = status === "edited" ? review?.edit : null;

  const onKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === "c" && status !== "confirmed") onConfirm(primary.id);
    else if (key === "e") onEdit(primary.id);
    else if (key === "r") onReject(primary.id);
  };

  const classes = [
    "card",
    `card-${incident.priority.level}`,
    awaiting ? "card-verify" : "",
    status === "confirmed" || status === "edited" ? "card-done" : "",
  ].filter(Boolean);

  return (
    <article className={classes.join(" ")} aria-labelledby={`${id}-title`} onKeyDown={onKeyDown}>
      <header className="card-top">
        <PriorityBadge level={incident.priority.level} score={incident.priority.score} />
        <h3 id={`${id}-title`}>
          <HazardIcon aria-hidden="true" size={17} />
          <span>{title}</span>
        </h3>
        <span className="card-meta mono">
          {TIME.format(new Date(primary.receivedAt))} · {primary.channel}
        </span>
      </header>

      <div className="tags">
        {status === "confirmed" ? (
          <span className="tag tag-ok">
            <BadgeCheck aria-hidden="true" size={13} />
            {t("verified")}
          </span>
        ) : null}
        {status === "edited" ? (
          <span className="tag tag-ok">
            <UserPen aria-hidden="true" size={13} />
            {t("edited")}
          </span>
        ) : null}
        {awaiting ? (
          <span className="tag tag-warn">
            <ShieldAlert aria-hidden="true" size={13} />
            {t("needsVerification")}
          </span>
        ) : null}
        {duplicates.length > 0 ? (
          <span className="tag tag-merge">
            <GitMerge aria-hidden="true" size={13} />
            {t("mergedReports", { count: incident.reportIds.length })}
          </span>
        ) : null}
        <span className="tag tag-muted">{primary.engine === "gemini" ? "Gemini" : "Rules"}</span>
      </div>

      <p className="reason">
        <strong>{t("why")}:</strong> {summarizeReasons(incident.priority)}
      </p>

      <FactChips extraction={primary.extraction} locationOverride={edit?.location} />

      {awaiting ? (
        <ul className="verify-reasons" aria-label={t("needsVerification")}>
          {primary.verificationReasons.map((reason) => (
            <li key={reason.code}>{reason.detail}</li>
          ))}
        </ul>
      ) : null}

      <blockquote className="source" lang={sourceLang(primary.extraction.language)}>
        <EvidenceText text={primary.maskedText} extraction={primary.extraction} />
      </blockquote>

      {edit ? (
        <p className="human-edit">
          <UserPen aria-hidden="true" size={14} />
          <strong>{t("edited")}:</strong> {edit.location ?? t("unknown")} · {edit.peopleCount ?? t("unknown")} · {t(edit.priority)}
          {edit.note ? ` · ${edit.note}` : ""}
        </p>
      ) : null}

      {incident.mergeReason ? (
        <details className="disclosure">
          <summary>{incident.mergeReason}</summary>
          <ul className="merged-list">
            {duplicates.map((reportId) => (
              <li key={reportId}>{reports.get(reportId)?.maskedText}</li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className="card-foot">
        <details className="disclosure">
          <summary>{t("details")}</summary>
          <ReportDetails report={primary} />
        </details>
        <ReviewActions
          status={status}
          subject={title}
          onConfirm={() => onConfirm(primary.id)}
          onEdit={() => onEdit(primary.id)}
          onReject={() => onReject(primary.id)}
          onRestore={() => onRestore(primary.id)}
        />
      </div>
    </article>
  );
}
