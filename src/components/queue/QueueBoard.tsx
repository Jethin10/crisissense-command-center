"use client";

import { CloudOff, ListOrdered, ShieldX, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { Incident, ReviewRecord, TriagedReport, TriageMeta } from "@/lib/domain/types";
import type { QueueView } from "@/lib/pipeline/queue";
import { useLocale } from "../common/LocaleProvider";
import { Tabs } from "../common/Tabs";
import { EmptyQueue } from "./EmptyQueue";
import { IncidentCard, type ReviewHandlers } from "./IncidentCard";

type Filter = "all" | "verify" | "verified" | "rejected";

function singleReportIncident(report: TriagedReport): Incident {
  return {
    id: `rej-${report.id}`,
    primaryReportId: report.id,
    reportIds: [report.id],
    mergeReason: null,
    priority: report.priority,
    hazard: report.extraction.hazard,
    locationLabel: report.extraction.location?.value ?? null,
    peopleCount: report.extraction.peopleCount?.value ?? null,
    needs: [],
  };
}

interface QueueBoardProps extends ReviewHandlers {
  view: QueueView;
  reports: readonly TriagedReport[];
  reviews: Readonly<Record<string, ReviewRecord>>;
  meta: TriageMeta | null;
  onClear: () => void;
  onLoadSamples?: () => void;
  onSimulate?: () => void;
}

/** The ranked action queue: incidents sorted by priority, with a dedicated verification lane. */
export function QueueBoard({ view, reports, reviews, meta, onClear, onLoadSamples, onSimulate, ...handlers }: QueueBoardProps) {
  const { t } = useLocale();
  const [filter, setFilter] = useState<Filter>("all");
  const byId = useMemo(() => new Map(reports.map((report) => [report.id, report])), [reports]);

  const statusOf = (id: string): string => reviews[id]?.status ?? "pending";
  const needsReview = view.incidents.filter(
    (incident) => byId.get(incident.primaryReportId)?.needsVerification && statusOf(incident.primaryReportId) === "pending",
  );
  const verified = view.incidents.filter((incident) => ["confirmed", "edited"].includes(statusOf(incident.primaryReportId)));
  const rejected = reports.filter((report) => statusOf(report.id) === "rejected");

  const lanes: Readonly<Record<Filter, readonly Incident[]>> = {
    all: view.incidents,
    verify: needsReview,
    verified,
    // Rejected reports are excluded from merging, so each is shown as its own single-report card.
    rejected: rejected.map(singleReportIncident),
  };
  const visible = lanes[filter];

  return (
    <section className="panel queue" aria-labelledby="queue-title" id="queue">
      <div className="queue-head">
        <h2 id="queue-title">
          <ListOrdered aria-hidden="true" size={18} /> {t("queueTitle")}
        </h2>
        {reports.length > 0 ? (
          <button type="button" className="btn btn-ghost btn-small" onClick={onClear}>
            <Trash2 aria-hidden="true" size={14} />
            {t("clearQueue")}
          </button>
        ) : null}
      </div>
      {meta?.fallbackReason ? (
        <p className="notice" role="status">
          <CloudOff aria-hidden="true" size={15} />
          {t("fallbackNotice", { reason: meta.fallbackReason.replace(/_/g, " ") })}
        </p>
      ) : null}
      {view.audit.violations.length > 0 ? (
        <p role="alert" className="error">
          <ShieldX aria-hidden="true" size={15} />
          {t("invariantViolation", { count: view.audit.violations.length })}
        </p>
      ) : null}
      <Tabs
        variant="pills"
        label={t("queueTitle")}
        active={filter}
        onChange={setFilter}
        items={[
          { key: "all", label: t("filterAll"), badge: view.incidents.length },
          { key: "verify", label: t("filterVerify"), badge: needsReview.length },
          { key: "verified", label: t("filterVerified"), badge: verified.length },
          { key: "rejected", label: t("filterRejected"), badge: rejected.length },
        ]}
      >
        {visible.length === 0 ? (
          <EmptyQueue onLoadSamples={reports.length === 0 ? onLoadSamples : undefined} onSimulate={reports.length === 0 ? onSimulate : undefined} />
        ) : (
          <ol className="cards" aria-live="polite" aria-relevant="additions">
            {visible.map((incident) => (
              <li key={incident.id}>
                <IncidentCard incident={incident} reports={byId} reviews={reviews} {...handlers} />
              </li>
            ))}
          </ol>
        )}
      </Tabs>
    </section>
  );
}
