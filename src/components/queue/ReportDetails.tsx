"use client";

import type { ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";
import { EvidenceText } from "./EvidenceText";

function Field({ label, value, evidence }: { label: string; value: string; evidence?: string | null }) {
  return (
    <div className="field-row">
      <dt>{label}</dt>
      <dd>
        {value}
        {evidence ? <span className="evidence-quote"> “{evidence}”</span> : null}
      </dd>
    </div>
  );
}

/** Three layers kept visibly separate: original text, AI extraction (with evidence), human decision. */
export function ReportDetails({ report, review }: { report: TriagedReport; review: ReviewRecord | undefined }) {
  const { t } = useLocale();
  const x = report.extraction;
  const unknown = t("unknown");
  return (
    <div className="report-details">
      <h4 className="visually-hidden">{t("sourceText")}</h4>
      <EvidenceText text={report.maskedText} extraction={x} />
      <dl className="fields">
        <Field label={t("location")} value={x.location?.value ?? unknown} evidence={x.location?.evidence} />
        <Field label={t("people")} value={x.peopleCount ? String(x.peopleCount.value) : unknown} evidence={x.peopleCount?.evidence} />
        <Field
          label={t("injuries")}
          value={x.injuries.status === "reported" ? `${x.injuries.count ?? ""} reported`.trim() : x.injuries.status === "none_reported" ? "none" : unknown}
          evidence={x.injuries.evidence}
        />
        <Field label={t("needs")} value={x.resourcesNeeded.map((need) => need.type.replace(/_/g, " ")).join(", ") || unknown} />
        <Field label={t("hazard")} value={x.hazard.replace(/_/g, " ")} />
        <Field label={t("languageDetected")} value={x.language.replace(/_/g, "-")} />
        <Field label={t("confidence")} value={`${Math.round(x.confidence * 100)}%`} />
      </dl>
      {review?.status === "edited" && review.edit ? (
        <p className="human-edit">
          <strong>{t("edited")}:</strong> {review.edit.location ?? unknown} · {review.edit.peopleCount ?? unknown} · {t(review.edit.priority)}
          {review.edit.note ? ` · ${review.edit.note}` : ""}
        </p>
      ) : null}
      <details>
        <summary>{t("pipelineTrace")}</summary>
        <ol className="trace">
          {report.trace.map((stage) => (
            <li key={stage.agent}>
              <code>{stage.version}</code> {stage.note}
            </li>
          ))}
          {report.audit.strippedFields.length > 0 ? <li>stripped: {report.audit.strippedFields.join(", ")}</li> : null}
          {report.security.piiRedactions > 0 ? <li>PII redactions: {report.security.piiRedactions}</li> : null}
        </ol>
      </details>
    </div>
  );
}
