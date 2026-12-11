import type { ResourceType } from "@/lib/domain/schema";
import type { Incident, ResourcePlan, ResourceSuggestion, UnmetNeed } from "@/lib/domain/types";
import { RESOURCE_TIER, RESPONSE_UNITS, type ResponseUnit } from "@/lib/knowledge/units";

export const PLANNER_VERSION = "planner@1.1.0";
const MAX_UNITS_PER_SUGGESTION = 3;

/**
 * Planner agent. Greedy, priority-ordered allocation of available units to incident needs.
 * Produces suggestions only: the types make `autoDispatch: true` unrepresentable.
 */
export function planResources(incidents: readonly Incident[], inventory: readonly ResponseUnit[] = RESPONSE_UNITS): ResourcePlan {
  const stock = new Map(inventory.map((unit) => [unit.id, unit.available]));
  const suggestions: ResourceSuggestion[] = [];
  const unmet: UnmetNeed[] = [];

  for (const incident of incidents) {
    const covered = new Set<ResourceType>();
    const needs = [...incident.needs].sort((a, b) => RESOURCE_TIER[a] - RESOURCE_TIER[b]);
    for (const need of needs) {
      if (covered.has(need)) continue;
      const unit = inventory.find((candidate) => candidate.provides.includes(need) && (stock.get(candidate.id) ?? 0) > 0);
      if (!unit) {
        unmet.push({ incidentId: incident.id, resource: need, reason: "No unit with remaining stock in the demo inventory" });
        continue;
      }
      const left = stock.get(unit.id) ?? 0;
      const wanted = Math.ceil((incident.peopleCount ?? 1) / unit.capacity);
      const quantity = Math.max(1, Math.min(wanted, left, MAX_UNITS_PER_SUGGESTION));
      stock.set(unit.id, left - quantity);
      for (const provided of unit.provides) if (incident.needs.includes(provided)) covered.add(provided);
      suggestions.push({
        incidentId: incident.id,
        rank: suggestions.length + 1,
        unitId: unit.id,
        unitLabel: unit.label,
        resource: need,
        quantity,
        rationale: `${incident.priority.level} incident${incident.locationLabel ? ` at ${incident.locationLabel}` : ""}: ${need.replace(/_/g, " ")}${incident.peopleCount ? ` for ${incident.peopleCount} people` : ""}`,
        status: "suggested",
        autoDispatch: false,
      });
    }
  }
  return { suggestions, unmet };
}
