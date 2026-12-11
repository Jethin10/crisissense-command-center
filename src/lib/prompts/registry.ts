import type { AgentName } from "@/lib/domain/types";
import { EXTRACTOR_PROMPTS } from "./extractor";
import { POLICY_MODULES } from "./policies";
import type { PromptModule } from "./types";

export const PROMPT_REGISTRY: readonly PromptModule[] = [...EXTRACTOR_PROMPTS, ...POLICY_MODULES];

/** Active version per agent. Throws at import time in tests if an agent has no active module. */
export function activeVersions(): Record<AgentName, string> {
  const agents: AgentName[] = ["extractor", "prioritizer", "deduper", "planner", "auditor"];
  return Object.fromEntries(
    agents.map((agent) => {
      const active = PROMPT_REGISTRY.find((module) => module.agent === agent && module.status === "active");
      if (!active) throw new Error(`No active prompt module for ${agent}`);
      return [agent, active.version];
    }),
  ) as Record<AgentName, string>;
}
