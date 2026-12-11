import type { AgentName } from "@/lib/domain/types";

export interface PromptModule {
  agent: AgentName;
  /** Semantic version; bump on any wording change so cached results and eval runs stay attributable. */
  version: string;
  status: "active" | "deprecated";
  /** "llm" prompts are sent to Gemini; "policy" modules are the versioned rule specs of deterministic agents. */
  kind: "llm" | "policy";
  summary: string;
  changelog: readonly string[];
  /** System instruction (llm) or human-readable policy (policy). */
  text: string;
}
