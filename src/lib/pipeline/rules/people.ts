import type { GroundedCount, Injuries } from "@/lib/domain/schema";
import { INJURY_PATTERN, NO_INJURY_PATTERN } from "@/lib/knowledge/lexicon";
import { NUMERAL_SOURCE, parseNumeral } from "@/lib/util/numbers";

const PEOPLE_NOUNS =
  "(?:people|persons?|ppl|members?|family members|log|logon|logo|lok|jon|jan|jaan|manush|admi|aadmi|villagers|children|kids|bachche|bacche|students|passengers|tourists?|patients?|marij|mariz|rogi|aurat|aurate|mahila|mohila|workers|fishermen|jele|labourers|elderly|women|men|জন|লোক|মানুষ|জনের|সদস্য|শিশু|রোগী|पर्यटक|लोग|लोगों|व्यक्ति|सदस्य|बच्चे|मरीज)";

const L = "(?<![\\p{L}\\p{N}])";
const R = "(?![\\p{L}\\p{N}])";

const PEOPLE_PATTERNS: RegExp[] = [
  // "ekjon" / "একজন" = one person (Bengali), a complete headcount on its own.
  new RegExp(`${L}(ekjon|একজন)${R}`, "giu"),
  new RegExp(`${L}(${NUMERAL_SOURCE})\\s*(?:-\\s*)?(?:[\\p{L}]+\\s+){0,1}${PEOPLE_NOUNS}${R}`, "giu"),
  new RegExp(`${L}family of (${NUMERAL_SOURCE})${R}`, "giu"),
  new RegExp(`${L}(?:we are|there are|hum|amra|ami(?:ra)?|हम|আমরা)\\s+(${NUMERAL_SOURCE})${R}`, "giu"),
  new RegExp(`${L}(${NUMERAL_SOURCE})\\s*(?:member|jon er|joner)\\s+(?:family|poribar|parivar|পরিবার|परिवार)${R}`, "giu"),
];

/** Units that turn a number into a measurement, not a headcount ("4 feet water", "3 baje", "2 km"). */
const MEASUREMENT_AFTER =
  /^\s*(?:feet|foot|ft|meter|metre|m|km|kilometer|inch|inches|hours?|hrs?|baje|ta baje|minutes?|mins?|days?|din|kg|litres?|%|percent|number|no\.?|gate|road)\b/i;

/**
 * Headcount extraction. A number only counts as people when it is attached to a people noun
 * or an explicit pattern ("family of 6", "we are 4"). Vague quantities ("many", "bahut log") stay null.
 * Returns the largest grounded count.
 */
export function extractPeopleCount(text: string): GroundedCount | null {
  let best: GroundedCount | null = null;
  for (const pattern of PEOPLE_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const numeral = match[1];
      if (!numeral) continue;
      const after = text.slice((match.index ?? 0) + match[0].indexOf(numeral) + numeral.length);
      if (MEASUREMENT_AFTER.test(after)) continue;
      const value = parseNumeral(numeral);
      if (value === null || value < 1 || value > 100_000) continue;
      if (!best || value > best.value) best = { value, evidence: match[0].trim() };
    }
  }
  return best;
}

const INJURY_COUNT = new RegExp(
  `${L}(${NUMERAL_SOURCE})\\s+(?:${PEOPLE_NOUNS}\\s+)?(?:are\\s+|is\\s+)?(?:badly\\s+|seriously\\s+)?(?:injured|hurt|wounded|ghaa?yal|zakhmi|aahat|ahoto|ahot|আহত|घायल)`,
  "iu",
);

/** Injury status with negation handling ("no one injured", "keu ahoto noy", "कोई घायल नहीं"). */
export function extractInjuries(text: string): Injuries {
  const negated = NO_INJURY_PATTERN.exec(text);
  if (negated) return { status: "none_reported", count: null, evidence: negated[0] };
  const counted = INJURY_COUNT.exec(text);
  if (counted) {
    const count = parseNumeral(counted[1] ?? "");
    return { status: "reported", count: count && count > 0 ? count : null, evidence: counted[0] };
  }
  const mention = INJURY_PATTERN.exec(text);
  if (mention) return { status: "reported", count: null, evidence: mention[0] };
  return { status: "unknown", count: null, evidence: null };
}
