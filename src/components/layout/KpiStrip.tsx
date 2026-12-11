"use client";

import { Activity, Layers, ShieldAlert, Siren, Users, type LucideIcon } from "lucide-react";
import type { ReviewRecord, TriagedReport } from "@/lib/domain/types";
import type { QueueView } from "@/lib/pipeline/queue";
import { useLocale } from "../common/LocaleProvider";

interface KpiStripProps {
  view: QueueView;
  reports: readonly TriagedReport[];
  reviews: Readonly<Record<string, ReviewRecord>>;
}

interface Tile {
  key: string;
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  tone: "critical" | "high" | "warn" | "neutral";
}

/** Situation overview: what an incoming shift lead needs in two seconds. */
export function KpiStrip({ view, reports, reviews }: KpiStripProps) {
  const { t } = useLocale();
  const byId = new Map(reports.map((report) => [report.id, report]));
  const count = (level: string): number => view.incidents.filter((incident) => incident.priority.level === level).length;
  const awaiting = view.incidents.filter((incident) => byId.get(incident.primaryReportId)?.needsVerification && !reviews[incident.primaryReportId]).length;
  const people = view.incidents.reduce((sum, incident) => sum + (incident.peopleCount ?? 0), 0);

  const tiles: Tile[] = [
    { key: "critical", label: t("critical"), value: count("critical"), hint: t("kpiOpen"), icon: Siren, tone: "critical" },
    { key: "high", label: t("high"), value: count("high"), hint: t("kpiOpen"), icon: Activity, tone: "high" },
    { key: "verify", label: t("kpiVerify"), value: awaiting, hint: t("kpiVerifyHint"), icon: ShieldAlert, tone: "warn" },
    {
      key: "incidents",
      label: t("kpiIncidents"),
      value: view.incidents.length,
      hint: t("kpiIncidentsHint", { count: reports.length }),
      icon: Layers,
      tone: "neutral",
    },
    { key: "people", label: t("kpiPeople"), value: people, hint: t("kpiPeopleHint"), icon: Users, tone: "neutral" },
  ];

  return (
    <section className="kpis" aria-label={t("kpiLabel")}>
      {tiles.map(({ key, label, value, hint, icon: Icon, tone }) => (
        <div key={key} className={`kpi kpi-${tone}${value > 0 ? " kpi-active" : ""}`}>
          <span className="kpi-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
          <div className="kpi-body">
            <span className="kpi-label">{label}</span>
            <span className="kpi-value">{value}</span>
            <span className="kpi-hint">{hint}</span>
          </div>
        </div>
      ))}
    </section>
  );
}
