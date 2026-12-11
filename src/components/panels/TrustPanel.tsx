"use client";

import { FlaskConical } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { PRIORITIES } from "@/lib/domain/schema";
import type { EvalReport, Rate, Split } from "@/lib/eval/types";
import { useLocale } from "../common/LocaleProvider";

type LoadState = { state: "loading" } | { state: "error" } | { state: "ready"; report: EvalReport };
type HeatCellStyle = CSSProperties & { "--heat": string };

const pct = (value: number): string => `${(value * 100).toFixed(1)}%`;
const rateDetail = (r: Rate): string => `${r.correct}/${r.total}`;
const toneFor = (rate: number): MetricProps["tone"] => (rate >= 0.999 ? "good" : rate < 0.8 ? "warn" : undefined);

interface MetricProps {
  label: string;
  value: string;
  detail: string;
  /** 0..1 fill for the bar; omit for count metrics. */
  fill?: number;
  /** "good" when higher is better and the metric is perfect, "ideal" when it is a zero-is-best count at zero. */
  tone?: "good" | "warn" | "ideal";
}

function isEvalReport(value: unknown): value is EvalReport {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return "cases" in value && typeof value.cases === "number" && "confusion" in value && "hallucination" in value;
}

function buildMetrics(report: EvalReport): MetricProps[] {
  return [
    {
      label: "Hallucination rate",
      value: pct(report.hallucination.rate),
      detail: `${report.hallucination.ungrounded}/${report.hallucination.claims} claims`,
      tone: report.hallucination.ungrounded === 0 ? "ideal" : "warn",
    },
    {
      label: "Fabrications caught",
      value: pct(report.stressTest.rate),
      detail: `${report.stressTest.caught}/${report.stressTest.fabricated}`,
      fill: report.stressTest.rate,
      tone: toneFor(report.stressTest.rate),
    },
    {
      label: "Urgency accuracy",
      value: pct(report.urgency.rate),
      detail: rateDetail(report.urgency),
      fill: report.urgency.rate,
      tone: toneFor(report.urgency.rate),
    },
    {
      label: "Within one level",
      value: pct(report.urgency.withinOne.rate),
      detail: rateDetail(report.urgency.withinOne),
      fill: report.urgency.withinOne.rate,
      tone: toneFor(report.urgency.withinOne.rate),
    },
    {
      label: "Critical recall",
      value: pct(report.criticalRecall.rate),
      detail: rateDetail(report.criticalRecall),
      fill: report.criticalRecall.rate,
      tone: toneFor(report.criticalRecall.rate),
    },
    {
      label: "Location accuracy",
      value: pct(report.location.rate),
      detail: rateDetail(report.location),
      fill: report.location.rate,
      tone: toneFor(report.location.rate),
    },
    {
      label: "People count",
      value: pct(report.peopleCount.rate),
      detail: rateDetail(report.peopleCount),
      fill: report.peopleCount.rate,
      tone: toneFor(report.peopleCount.rate),
    },
    {
      label: "Verification recall",
      value: pct(report.verificationRecall.rate),
      detail: rateDetail(report.verificationRecall),
      fill: report.verificationRecall.rate,
      tone: toneFor(report.verificationRecall.rate),
    },
    {
      label: "Unsafe merges",
      value: String(report.dedup.unsafeMerges),
      detail: `${report.dedup.correctMerges}/${report.dedup.expectedMerges} merges found`,
      tone: report.dedup.unsafeMerges === 0 ? "ideal" : "warn",
    },
    {
      label: "PII leaks",
      value: String(report.piiLeaks),
      detail: "masked output scan",
      tone: report.piiLeaks === 0 ? "ideal" : "warn",
    },
  ];
}

function Metric({ label, value, detail, fill, tone }: MetricProps) {
  return (
    <div className={`metric${tone ? ` metric-${tone}` : ""}`}>
      <dt>{label}</dt>
      <dd>
        <span className="metric-value mono">{value}</span>
        <span className="hint">{detail}</span>
        {fill !== undefined ? (
          <span className="meter meter-small" aria-hidden="true">
            <span style={{ width: `${Math.round(fill * 100)}%` }} />
          </span>
        ) : null}
      </dd>
    </div>
  );
}

function ConfusionMatrix({ confusion }: { confusion: EvalReport["confusion"] }) {
  const { t } = useLocale();
  const max = Math.max(1, ...PRIORITIES.flatMap((row) => PRIORITIES.map((col) => confusion[row]?.[col] ?? 0)));
  return (
    <table className="data-table confusion">
      <caption>Urgency confusion matrix (rows: expected, columns: predicted)</caption>
      <thead>
        <tr>
          <th scope="col">expected ↓ · predicted →</th>
          {PRIORITIES.map((level) => (
            <th key={level} scope="col">
              {t(level)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {PRIORITIES.map((row) => (
          <tr key={row}>
            <th scope="row">{t(row)}</th>
            {PRIORITIES.map((col) => {
              const value = confusion[row]?.[col] ?? 0;
              const style: HeatCellStyle = { "--heat": String(value / max) };
              return (
                <td key={col} className={row === col ? "diag" : value > 0 ? "off" : undefined} style={style}>
                  {value}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Live accuracy and hallucination metrics, computed by running the real pipeline on labelled data. */
export function TrustPanel() {
  const { t } = useLocale();
  const [split, setSplit] = useState<Split>("heldout");
  const [load, setLoad] = useState<LoadState>({ state: "loading" });

  useEffect(() => {
    let active = true;
    setLoad({ state: "loading" });
    fetch(`/api/eval?split=${split}`)
      .then((response): Promise<unknown> => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((payload) => {
        if (!active) return;
        if (isEvalReport(payload)) setLoad({ state: "ready", report: payload });
        else setLoad({ state: "error" });
      })
      .catch(() => active && setLoad({ state: "error" }));
    return () => {
      active = false;
    };
  }, [split]);

  return (
    <div className="trust-panel">
      <div className="trust-head">
        <h3>
          <FlaskConical aria-hidden="true" size={16} /> {t("trustTitle")}
        </h3>
        <label className="select-compact inline-field">
          Dataset split
          <select value={split} onChange={(event) => setSplit(event.target.value === "dev" ? "dev" : "heldout")}>
            <option value="heldout">held-out</option>
            <option value="dev">dev</option>
          </select>
        </label>
      </div>
      {load.state === "loading" ? (
        <p role="status" className="hint">
          <span className="spinner" aria-hidden="true" /> {t("trustLoading")}
        </p>
      ) : null}
      {load.state === "error" ? (
        <p role="alert" className="error">
          {t("trustError")}
        </p>
      ) : null}
      {load.state === "ready" ? (
        <>
          <p className="hint">
            {load.report.cases} cases · engine: {load.report.engine} · {Object.values(load.report.promptVersions).join(", ")}
          </p>
          <dl className="metrics">
            {buildMetrics(load.report).map((metric) => (
              <Metric key={metric.label} {...metric} />
            ))}
          </dl>
          <ConfusionMatrix confusion={load.report.confusion} />
        </>
      ) : null}
    </div>
  );
}
