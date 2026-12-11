"use client";

import type { TriagedReport } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";
import { humanize } from "../common/icons";

function Field({ label, value, evidence }: { label: string; value: string; evidence?: string | null }) {
  return (
    <div className="field-row">
      <dt>{label}</dt>
      <dd>
        {value}
        {evidence ? <q className="evidence-quote">{evidence}</q> : null}
      </dd>
    </div>
  );
}

/** Full AI extraction with every field's verbatim evidence, confidence and the agent trace. */
export function ReportDetails({ report }: { report: TriagedReport }) {
  const { t } = useLocale();
  const x = report.extraction;
  const unknown = t("unknown");
  const confidence = Math.round(x.confidence * 100);
  return (
    <div className="report-details">
      <dl className="fields">
        <Field label={t("location")} value={x.location?.value ?? unknown} evidence={x.location?.evidence} />
        <Field label={t("people")} value={x.peopleCount ? String(x.peopleCount.value) : unknown} evidence={x.peopleCount?.evidence} />
        <Field
          label={t("injuries")}
          value={
            x.injuries.status === "reported"
              ? `${x.injuries.count ?? ""} ${t("injured")}`.trim()
              : x.injuries.status === "none_reported"
                ? t("noInjuries")
                : unknown
          }
          evidence={x.injuries.evidence}
        />
        <Field label={t("needs")} value={x.resourcesNeeded.map((need) => humanize(need.type)).join(", ") || unknown} />
        <Field label={t("hazard")} value={humanize(x.hazard)} />
        <Field label={t("languageDetected")} value={x.language.replace(/_/g, "-")} />
      </dl>
      <div className="confidence">
        <span className="eyebrow">{t("confidence")}</span>
        <div className="meter meter-small" aria-hidden="true">
          <span className={confidence < 60 ? "meter-warn" : undefined} style={{ width: `${confidence}%` }} />
        </div>
        <span className="mono">{confidence}%</span>
      </div>
      <p className="eyebrow">{t("pipelineTrace")}</p>
      <ol className="trace">
        {report.trace.map((stage) => (
          <li key={stage.agent}>
            <code>{stage.version}</code>
            <span>{stage.note}</span>
          </li>
        ))}
        {report.audit.strippedFields.length > 0 ? (
          <li>
            <code>stripped</code>
            <span>{report.audit.strippedFields.join(", ")}</span>
          </li>
        ) : null}
        {report.security.piiRedactions > 0 ? (
          <li>
            <code>pii</code>
            <span>{report.security.piiRedactions} redacted</span>
          </li>
        ) : null}
      </ol>
    </div>
  );
}
