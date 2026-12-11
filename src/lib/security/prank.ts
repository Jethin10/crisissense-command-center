export interface PrankCheck {
  suspected: boolean;
  signals: string[];
}

const PRANK_RULES: Array<{ id: string; pattern: RegExp }> = [
  {
    id: "self_declared_joke",
    pattern: /\b(?:just kidding|jk|prank|april fool|only joking|mazaak|mazak|majak|moja korchi|maja korchi|test message|testing 123)\b|মজা করছি|मज़ाक|मजाक/iu,
  },
  { id: "laughter", pattern: /(?:😂|🤣|😜|😆){2,}|\b(?:ha){3,}\b|\blo+l\b|\blmao\b/iu },
  { id: "fantasy", pattern: /\b(?:alien|aliens|ufo|zombie|zombies|dragon|godzilla|ghost army|dinosaur|mermaid)\b/i },
  { id: "implausible_scale", pattern: /\b(?:\d{5,}|million|lakh|crore)\s+(?:people|log|jon|lok)\b/i },
];

/** Heuristic prank detector - flags for review, never auto-rejects. */
export function detectPrank(text: string): PrankCheck {
  const signals = PRANK_RULES.filter((rule) => rule.pattern.test(text)).map((rule) => rule.id);
  return { suspected: signals.length > 0, signals };
}
