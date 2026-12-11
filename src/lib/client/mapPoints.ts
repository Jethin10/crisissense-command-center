import type { Priority } from "@/lib/domain/schema";
import type { ReviewRecord, TriagedReport } from "@/lib/domain/types";
import { effectiveReport } from "@/lib/pipeline/effective";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  priority: Priority;
  people: number | null;
}

/**
 * The map's only data source. A report is plotted iff a human confirmed/edited it AND its location
 * resolves to a gazetteer entry. AI-only and unlocated reports are never plotted.
 */
export function verifiedMapPoints(reports: readonly TriagedReport[], reviews: Readonly<Record<string, ReviewRecord>>): MapPoint[] {
  return reports.flatMap((report) => {
    const view = effectiveReport(report, reviews[report.id]);
    if (!view.humanVerified || !view.coordinates || !view.locationLabel) return [];
    return [
      { id: report.id, lat: view.coordinates.lat, lng: view.coordinates.lng, label: view.locationLabel, priority: view.priority, people: view.peopleCount },
    ];
  });
}
