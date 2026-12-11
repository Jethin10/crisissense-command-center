import { describe, expect, it } from "vitest";
import type { Incident } from "@/lib/domain/types";
import { dedupe } from "@/lib/pipeline/deduper";
import { planResources } from "@/lib/pipeline/planner";
import { buildQueue } from "@/lib/pipeline/queue";
import { triageOne } from "./fixtures";

describe("dedupe", () => {
  it("merges same-place reports with corroborating details, keeping the highest priority as primary", async () => {
    const a = await triageOne("Sutahata mein 5 log chhat pe phase hue hain", "2026-12-11T20:00:00.000Z");
    const b = await triageOne("SUTAHATA 5 people on roof water rising send boat", "2026-12-11T20:30:00.000Z");
    const incidents = dedupe([a, b]);
    expect(incidents).toHaveLength(1);
    expect(incidents[0]?.reportIds).toHaveLength(2);
    expect(incidents[0]?.mergeReason).toMatch(/same location "Sutahata"/);
    expect(incidents[0]?.peopleCount).toBe(5);
  });
  it("never merges reports without location, even with identical text", async () => {
    const a = await triageOne("need rescue boat, 10 people on roof");
    const b = await triageOne("need rescue boat, 10 people on roof");
    expect(dedupe([a, b])).toHaveLength(2);
  });
  it("does not merge different incidents in the same town", async () => {
    const a = await triageOne("Haldia te 3 jon ahoto, rokto porche");
    const b = await triageOne("Haldia relief camp e 200 jon er khabar lagbe");
    expect(dedupe([a, b])).toHaveLength(2);
  });
  it("does not treat a coincidental small headcount as corroboration across different hazards", async () => {
    const a = await triageOne("Haldia, 3 log ghayal");
    const b = await triageOne("Haldia te bonna, 3 jon er khabar nei");
    expect(a.extraction.hazard).not.toBe(b.extraction.hazard);
    expect(dedupe([a, b])).toHaveLength(2);
  });
  it("respects the time window and incompatible hazards", async () => {
    const a = await triageOne("Sutahata 5 log phase hue hain flood", "2026-12-11T20:00:00.000Z");
    const late = await triageOne("Sutahata 5 log phase hue hain flood", "2026-12-12T02:00:00.000Z");
    const fire = await triageOne("Sutahata te agun, 5 jon atke", "2026-12-11T20:10:00.000Z");
    expect(dedupe([a, late, fire])).toHaveLength(3);
  });
  it("excludes rejected reports and uses operator edits for location", async () => {
    const a = await triageOne("5 log phase hue hain flood");
    const b = await triageOne("Sutahata 5 log phase hue hain flood");
    const edited = dedupe([a, b], {
      [a.id]: { status: "edited", edit: { location: "Sutahata", peopleCount: 5, priority: "critical", note: "" }, updatedAt: null },
    });
    expect(edited).toHaveLength(1);
    const rejected = dedupe([a, b], { [a.id]: { status: "rejected", edit: null, updatedAt: null } });
    expect(rejected.flatMap((incident) => incident.reportIds)).not.toContain(a.id);
  });
});

function incident(overrides: Partial<Incident>): Incident {
  return {
    id: "inc",
    primaryReportId: "r",
    reportIds: ["r"],
    mergeReason: null,
    priority: { level: "high", score: 50, reasons: [] },
    hazard: "flood",
    locationLabel: "Haldia",
    peopleCount: null,
    needs: [],
    ...overrides,
  };
}

describe("planResources", () => {
  it("emits suggestions only, in priority order, never auto-dispatch", () => {
    const plan = planResources([
      incident({ id: "a", priority: { level: "critical", score: 90, reasons: [] }, needs: ["food", "rescue_boat"], peopleCount: 20 }),
      incident({ id: "b", needs: ["ambulance"] }),
    ]);
    expect(plan.suggestions.map((s) => [s.incidentId, s.resource])).toEqual([
      ["a", "rescue_boat"],
      ["a", "food"],
      ["b", "ambulance"],
    ]);
    expect(plan.suggestions.every((s) => s.status === "suggested" && s.autoDispatch === false)).toBe(true);
    expect(plan.suggestions[0]?.quantity).toBe(3);
  });
  it("covers several needs with one multi-role unit", () => {
    const plan = planResources([incident({ needs: ["rescue_boat", "search_rescue"] })]);
    expect(plan.suggestions).toHaveLength(1);
  });
  it("reports unmet needs when stock runs out", () => {
    const inventory = [{ id: "amb", label: "Ambulance", provides: ["ambulance"] as const, available: 1, capacity: 2 }];
    const plan = planResources([incident({ id: "a", needs: ["ambulance"] }), incident({ id: "b", needs: ["ambulance"] })], inventory);
    expect(plan.suggestions).toHaveLength(1);
    expect(plan.unmet).toEqual([{ incidentId: "b", resource: "ambulance", reason: expect.stringMatching(/No unit/) }]);
  });
});

describe("buildQueue", () => {
  it("runs deduper, planner and auditor with zero invariant violations", async () => {
    const reports = await Promise.all([
      triageOne("Sutahata mein 5 log chhat pe phase hue hain"),
      triageOne("Mahishadal e labour pain, ambulance lagbe"),
      triageOne("lol aliens 😂😂"),
    ]);
    const view = buildQueue(reports);
    expect(view.incidents[0]?.priority.level).toBe("critical");
    expect(view.plan.suggestions.length).toBeGreaterThan(0);
    expect(view.audit.violations).toEqual([]);
  });
});
