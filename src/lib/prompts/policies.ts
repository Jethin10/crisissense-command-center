import type { PromptModule } from "./types";

/**
 * Versioned specifications of the deterministic agents. They are code, not LLM prompts, by design:
 * ranking, merging, planning and auditing must be reproducible and cannot be talked out of their rules.
 */
export const POLICY_MODULES: readonly PromptModule[] = [
  {
    agent: "prioritizer",
    version: "prioritizer@2.2.0",
    status: "active",
    kind: "policy",
    summary: "Explainable 0-100 score with a life-safety floor; model urgency never lowers, raises fully only with grounded life-threat evidence.",
    changelog: [
      "2.2.0 - evidence-backed escalation: grounded life-threat quotes let Gemini raise fully, otherwise one level",
      "2.1.0 - model urgency ignored when injection suspected",
      "2.0.0 - life-safety floor",
      "1.0.0 - additive score",
    ],
    text: "score = hazard base + life threats (25 first, +10 each) + injuries (15/20) + people (3-15) + vulnerable (10) + life-tier need (5). >=70 critical, >=45 high, >=25 medium. Immediate threats (drowning, swept away, unconscious, debris, labour, cardiac, snakebite, bleeding, live wire) or trapped+water force critical.",
  },
  {
    agent: "deduper",
    version: "deduper@1.3.0",
    status: "active",
    kind: "policy",
    summary: "Merges reports of one incident only with grounded location evidence on both sides plus a corroborating detail.",
    changelog: [
      "1.3.0 - headcount corroboration also requires the same hazard (coincidental small counts)",
      "1.2.0 - compatible-hazard check and corroboration requirement",
      "1.1.0 - 3 hour window",
      "1.0.0 - gazetteer/location key merge",
    ],
    text: "Merge A and B only if: both locations are non-null and grounded; same gazetteer id, or identical normalised free-text location; hazards compatible; received within 180 minutes; and one corroborating signal (same headcount with the same hazard, same life-threat type, or token Jaccard >= 0.35). Text similarity alone never merges. Missing location never merges.",
  },
  {
    agent: "planner",
    version: "planner@1.1.0",
    status: "active",
    kind: "policy",
    summary: "Greedy, priority-ordered allocation of the demo inventory. Output is suggestions only.",
    changelog: ["1.1.0 - unmet-need reporting", "1.0.0 - priority ordered greedy plan"],
    text: "Walk incidents by priority then score; for each need pick the first unit type (life-saving tier first) with stock; size by people/capacity. Every suggestion has status 'suggested' and autoDispatch false. Rejected reports are never planned for.",
  },
  {
    agent: "auditor",
    version: "auditor@2.0.0",
    status: "active",
    kind: "policy",
    summary: "Independent invariant checker: grounding, verification gate, merge safety, no auto-dispatch.",
    changelog: ["2.0.0 - queue-level invariants (merges, plan)", "1.0.0 - per-report grounding"],
    text: "Invariants: (1) every field has verbatim evidence, (2) numbers appear in their evidence, (3) stripped field caps confidence at 0.5, (4) injection/prank/low confidence/missing location route to human verification, (5) map coordinates only from the gazetteer, (6) no merge without grounded location, (7) no suggestion can auto-dispatch.",
  },
];
