"use client";

import { ClipboardList, Gauge, Map, ScrollText } from "lucide-react";
import { useState } from "react";
import type { MapPoint } from "@/lib/client/mapPoints";
import type { AuditLogEntry } from "@/lib/domain/types";
import type { QueueView } from "@/lib/pipeline/queue";
import { useLocale } from "../common/LocaleProvider";
import { Tabs } from "../common/Tabs";
import { AuditLogPanel } from "./AuditLogPanel";
import { PlanPanel } from "./PlanPanel";
import { TrustPanel } from "./TrustPanel";
import { VerifiedMap } from "./VerifiedMap";

type PanelKey = "map" | "plan" | "trust" | "audit";

export function SidePanels({ view, points, log }: { view: QueueView; points: readonly MapPoint[]; log: readonly AuditLogEntry[] }) {
  const { t } = useLocale();
  const [active, setActive] = useState<PanelKey>("plan");
  return (
    <section className="panel side" aria-label={t("panelPlan")}>
      <Tabs
        label={t("panelPlan")}
        active={active}
        onChange={setActive}
        items={[
          { key: "plan", label: t("tabPlan"), badge: view.plan.suggestions.length, icon: ClipboardList },
          { key: "map", label: t("tabMap"), badge: points.length, icon: Map },
          { key: "trust", label: t("tabTrust"), icon: Gauge },
          { key: "audit", label: t("tabAudit"), icon: ScrollText },
        ]}
      >
        {active === "map" ? <VerifiedMap points={points} /> : null}
        {active === "plan" ? <PlanPanel plan={view.plan} incidents={view.incidents} /> : null}
        {active === "trust" ? <TrustPanel /> : null}
        {active === "audit" ? <AuditLogPanel log={log} /> : null}
      </Tabs>
    </section>
  );
}
