"use client";

import { ShieldCheck, TriangleAlert } from "lucide-react";
import type { Incident, ResourcePlan, ResourceSuggestion } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";
import { PriorityBadge } from "../common/PriorityBadge";
import { humanize, RESOURCE_ICON } from "../common/icons";

/** Priority-ordered resource suggestions, grouped by incident. There is deliberately no dispatch button. */
export function PlanPanel({ plan, incidents }: { plan: ResourcePlan; incidents: readonly Incident[] }) {
  const { t } = useLocale();
  const byIncident = new Map<string, ResourceSuggestion[]>();
  for (const suggestion of plan.suggestions) byIncident.set(suggestion.incidentId, [...(byIncident.get(suggestion.incidentId) ?? []), suggestion]);
  const ordered = incidents.filter((incident) => byIncident.has(incident.id));

  return (
    <div className="plan-panel">
      <p className="notice notice-safe">
        <ShieldCheck aria-hidden="true" size={16} />
        {t("planNote")}
      </p>
      {ordered.length === 0 ? (
        <p className="empty">{t("planEmpty")}</p>
      ) : (
        <ol className="plan-groups">
          {ordered.map((incident) => (
            <li key={incident.id} className={`plan-group plan-${incident.priority.level}`}>
              <div className="plan-group-head">
                <PriorityBadge level={incident.priority.level} />
                <span className="plan-place">{incident.locationLabel ?? t("unknown")}</span>
                {incident.peopleCount ? <span className="hint mono">{incident.peopleCount} ppl</span> : null}
              </div>
              <ul className="plan-units">
                {(byIncident.get(incident.id) ?? []).map((suggestion) => {
                  const Icon = RESOURCE_ICON[suggestion.resource];
                  return (
                    <li key={suggestion.unitId} className="plan-unit" title={suggestion.rationale}>
                      <span className="unit-icon" aria-hidden="true">
                        <Icon size={15} />
                      </span>
                      <span className="unit-name">
                        <strong>
                          {suggestion.quantity} × {suggestion.unitLabel}
                        </strong>
                        <span className="hint">
                          {t("suggestionFor")} {humanize(suggestion.resource)}
                        </span>
                      </span>
                      <span className="unit-rank mono">#{suggestion.rank}</span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {plan.unmet.length > 0 ? (
        <div className="unmet">
          <h3>
            <TriangleAlert aria-hidden="true" size={15} /> {t("unmet")}
          </h3>
          <ul>
            {plan.unmet.map((need) => (
              <li key={`${need.incidentId}-${need.resource}`}>
                {humanize(need.resource)}: {need.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
