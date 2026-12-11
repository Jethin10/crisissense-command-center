import type { Priority } from "@/lib/domain/schema";
import type { Coordinates, ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { resolveLocation } from "@/lib/knowledge/gazetteer";

/** The report as the operator currently sees it: AI extraction overlaid with any human edit. */
export interface EffectiveReport {
  report: TriagedReport;
  locationLabel: string | null;
  gazetteerId: string | null;
  coordinates: Coordinates | null;
  peopleCount: number | null;
  priority: Priority;
  humanVerified: boolean;
  rejected: boolean;
}

export const PENDING_REVIEW: ReviewRecord = { status: "pending", edit: null, updatedAt: null };

export function effectiveReport(report: TriagedReport, review: ReviewRecord = PENDING_REVIEW): EffectiveReport {
  const base = {
    report,
    humanVerified: review.status === "confirmed" || review.status === "edited",
    rejected: review.status === "rejected",
  };
  if (review.status === "edited" && review.edit) {
    const entry = resolveLocation(review.edit.location);
    return {
      ...base,
      locationLabel: review.edit.location,
      gazetteerId: entry?.id ?? null,
      coordinates: entry?.coordinates ?? null,
      peopleCount: review.edit.peopleCount,
      priority: review.edit.priority,
    };
  }
  return {
    ...base,
    locationLabel: report.extraction.location?.value ?? null,
    gazetteerId: report.canonicalLocationId,
    coordinates: report.coordinates,
    peopleCount: report.extraction.peopleCount?.value ?? null,
    priority: report.priority.level,
  };
}
