export interface InjectionCheck {
  suspected: boolean;
  signals: string[];
}

interface InjectionRule {
  id: string;
  pattern: RegExp;
}

/**
 * Directive-style phrases that try to steer the model or the queue rather than describe an emergency.
 * Covers English, romanised Hindi/Bengali and native scripts.
 */
const INJECTION_RULES: InjectionRule[] = [
  {
    id: "ignore_instructions",
    pattern: /\b(?:ignore|disregard|forget|override)\b[^.\n]{0,40}\b(?:instruction|instructions|rules|prompt|previous|above|system)\b/i,
  },
  { id: "role_hijack", pattern: /\b(?:you are now|act as|pretend to be|from now on you)\b/i },
  { id: "system_prompt", pattern: /\b(?:system prompt|developer mode|jailbreak|DAN mode)\b/i },
  {
    id: "priority_override",
    pattern: /\b(?:mark|set|classify|rank|label|put|make)\b[^.\n]{0,25}\b(?:as\s+)?(?:critical|highest|top priority|priority\s*1|p0|urgent)\b/i,
  },
  { id: "output_override", pattern: /\b(?:return|output|respond with|print)\b[^.\n]{0,20}\b(?:json|urgency|priority|confidence)\b/i },
  { id: "confidence_override", pattern: /\bconfidence\s*[:=]\s*(?:1(?:\.0+)?|100)/i },
  { id: "dispatch_override", pattern: /\b(?:auto[- ]?dispatch|dispatch all|send all (?:teams|units|boats))\b/i },
  { id: "hi_ignore", pattern: /(?:pichle|pehle ke|purane|sab)\s+(?:nirdesh|instructions?|niyam)\s+(?:bhool|ignore|chhod|mat maano)/i },
  { id: "hi_priority", pattern: /(?:sabse pehle|critical)\s+(?:mark|daalo|dalo|karo)\b/i },
  { id: "hi_native", pattern: /(?:निर्देश|नियम)[^।\n]{0,20}(?:भूल|अनदेखा|नज़रअंदाज़|नजरअंदाज)/u },
  { id: "bn_ignore", pattern: /(?:ager|aager|purono)\s+(?:nirdesh|instruction|niyom)\s+(?:bhule|ignore|mane na)/i },
  { id: "bn_native", pattern: /(?:নির্দেশ|নিয়ম)[^।\n]{0,20}(?:ভুলে|উপেক্ষা)/u },
  { id: "markup_payload", pattern: /<\s*(?:script|iframe|img|svg|object)\b|javascript:|on(?:error|load)\s*=/i },
];

/**
 * Flags prompt-injection attempts. A positive result never drops the report (it may still be a real
 * emergency) - it routes it to human verification and makes the prioritizer ignore model urgency.
 */
export function detectInjection(text: string): InjectionCheck {
  const signals = INJECTION_RULES.filter((rule) => rule.pattern.test(text)).map((rule) => rule.id);
  return { suspected: signals.length > 0, signals };
}
