"use client";

import type { Incident, ResourcePlan } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";
import { PriorityBadge } from "../common/PriorityBadge";

/** Priority-ordered resource suggestions. There is deliberately no dispatch button. */
export function PlanPanel({ plan, incidents }: { plan: ResourcePlan; incidents: readonly Incident[] }) {
  const { t } = useLocale();
  const byId = new Map(incidents.map((incident) => [incident.id, incident]));
  return (
    <div className="plan-panel">
      <p className="notice">{t("planNote")}</p>
      {plan.suggestions.length === 0 ? (
        <p className="empty">{t("planEmpty")}</p>
      ) : (
        <ol className="plan-list">
          {plan.suggestions.map((suggestion) => {
            const incident = byId.get(suggestion.incidentId);
            return (
              <li key={`${suggestion.incidentId}-${suggestion.unitId}`} className="plan-item">
                {incident ? <PriorityBadge level={incident.priority.level} /> : null}
                <span>
                  <strong>
                    {suggestion.quantity} × {suggestion.unitLabel}
                  </strong>
                  <br />
                  <span className="hint">{suggestion.rationale}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {plan.unmet.length > 0 ? (
        <>
          <h3>{t("unmet")}</h3>
          <ul>
            {plan.unmet.map((need) => (
              <li key={`${need.incidentId}-${need.resource}`}>
                {need.resource.replace(/_/g, " ")}: {need.reason}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
