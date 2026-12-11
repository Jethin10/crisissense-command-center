"use client";

import { useEffect, useState } from "react";
import { PRIORITIES } from "@/lib/domain/schema";
import type { EvalReport, Rate, Split } from "@/lib/eval/types";
import { useLocale } from "../common/LocaleProvider";

type LoadState = { state: "loading" } | { state: "error" } | { state: "ready"; report: EvalReport };

const pct = (value: number): string => `${(value * 100).toFixed(1)}%`;

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="metric">
      <dt>{label}</dt>
      <dd>
        <span className="metric-value">{value}</span> <span className="hint">{detail}</span>
      </dd>
    </div>
  );
}

const rateDetail = (r: Rate): string => `${r.correct}/${r.total}`;

/** Live accuracy and hallucination metrics, computed by running the real pipeline on labelled data. */
export function TrustPanel() {
  const { t } = useLocale();
  const [split, setSplit] = useState<Split>("heldout");
  const [load, setLoad] = useState<LoadState>({ state: "loading" });

  useEffect(() => {
    let active = true;
    setLoad({ state: "loading" });
    fetch(`/api/eval?split=${split}`)
      .then((response) => (response.ok ? (response.json() as Promise<EvalReport>) : Promise.reject(new Error(String(response.status)))))
      .then((report) => active && setLoad({ state: "ready", report }))
      .catch(() => active && setLoad({ state: "error" }));
    return () => {
      active = false;
    };
  }, [split]);

  return (
    <div className="trust-panel">
      <div className="trust-head">
        <h3>{t("trustTitle")}</h3>
        <label className="inline-field">
          split
          <select value={split} onChange={(event) => setSplit(event.target.value === "dev" ? "dev" : "heldout")}>
            <option value="heldout">held-out</option>
            <option value="dev">dev</option>
          </select>
        </label>
      </div>
      {load.state === "loading" ? <p role="status">{t("trustLoading")}</p> : null}
      {load.state === "error" ? <p role="alert">{t("trustError")}</p> : null}
      {load.state === "ready" ? (
        <>
          <p className="hint">
            {load.report.cases} cases · engine: {load.report.engine} · {Object.values(load.report.promptVersions).join(", ")}
          </p>
          <dl className="metrics">
            <Metric label="Urgency accuracy" value={pct(load.report.urgency.rate)} detail={rateDetail(load.report.urgency)} />
            <Metric label="Within one level" value={pct(load.report.urgency.withinOne.rate)} detail={rateDetail(load.report.urgency.withinOne)} />
            <Metric label="Critical recall" value={pct(load.report.criticalRecall.rate)} detail={rateDetail(load.report.criticalRecall)} />
            <Metric
              label="Hallucination rate"
              value={pct(load.report.hallucination.rate)}
              detail={`${load.report.hallucination.ungrounded}/${load.report.hallucination.claims} claims`}
            />
            <Metric
              label="Fabrications caught"
              value={pct(load.report.stressTest.rate)}
              detail={`${load.report.stressTest.caught}/${load.report.stressTest.fabricated}`}
            />
            <Metric label="Location accuracy" value={pct(load.report.location.rate)} detail={rateDetail(load.report.location)} />
            <Metric label="People count" value={pct(load.report.peopleCount.rate)} detail={rateDetail(load.report.peopleCount)} />
            <Metric label="Verification recall" value={pct(load.report.verificationRecall.rate)} detail={rateDetail(load.report.verificationRecall)} />
            <Metric
              label="Unsafe merges"
              value={String(load.report.dedup.unsafeMerges)}
              detail={`${load.report.dedup.correctMerges}/${load.report.dedup.expectedMerges} merges found`}
            />
            <Metric label="PII leaks" value={String(load.report.piiLeaks)} detail="masked output scan" />
          </dl>
          <table className="data-table confusion">
            <caption>Urgency confusion matrix (rows: expected, columns: predicted)</caption>
            <thead>
              <tr>
                <th scope="col">expected \ predicted</th>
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
                  {PRIORITIES.map((col) => (
                    <td key={col} className={row === col ? "diag" : undefined}>
                      {load.report.confusion[row]?.[col] ?? 0}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </div>
  );
}
