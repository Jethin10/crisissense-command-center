import type { Language } from "@/lib/domain/schema";
import { BENGALI_ROMAN_WORDS, ENGLISH_WORDS, HINDI_ROMAN_WORDS } from "@/lib/knowledge/lexicon";

export interface LanguageDetection {
  language: Language;
  /** Languages that contributed (for code-mixed reports), e.g. ["hindi", "english"]. */
  components: Array<Exclude<Language, "code_mixed" | "unknown">>;
  romanized: boolean;
}

const DEVANAGARI = /[ऀ-ॿ]/gu;
const BENGALI = /[ঀ-৿]/gu;

/**
 * Script + function-word language identification. Handles native scripts, romanised Hindi
 * ("paani bhar gaya hai"), romanised Bengali ("jol barche, amra atke achi") and code-mixing.
 */
export function detectLanguage(text: string): LanguageDetection {
  const devanagari = text.match(DEVANAGARI)?.length ?? 0;
  const bengali = text.match(BENGALI)?.length ?? 0;
  const latinTokens = (text.toLowerCase().match(/[a-z]{2,}/g) ?? []).filter(Boolean);

  const hits = { hindi: 0, bengali: 0, english: 0 };
  for (const token of latinTokens) {
    if (HINDI_ROMAN_WORDS.has(token)) hits.hindi += 1;
    if (BENGALI_ROMAN_WORDS.has(token)) hits.bengali += 1;
    if (ENGLISH_WORDS.has(token)) hits.english += 1;
  }

  const shortText = latinTokens.length < 6;
  const present = (count: number): boolean => count >= 2 || (shortText && count >= 1);

  const components = new Set<LanguageDetection["components"][number]>();
  if (devanagari >= 2) components.add("hindi");
  if (bengali >= 2) components.add("bengali");

  // Romanised Hindi and Bengali share vocabulary; only keep the stronger one unless both are clear.
  const hindiRoman = present(hits.hindi);
  const bengaliRoman = present(hits.bengali);
  if (hindiRoman && (!bengaliRoman || hits.hindi >= hits.bengali)) components.add("hindi");
  if (bengaliRoman && (!hindiRoman || hits.bengali > hits.hindi)) components.add("bengali");
  if (present(hits.english)) components.add("english");

  const list = [...components];
  const romanized = (hindiRoman || bengaliRoman) && devanagari < 2 && bengali < 2;
  if (list.length === 0) return { language: "unknown", components: [], romanized: false };
  if (list.length === 1) return { language: list[0] ?? "unknown", components: list, romanized };
  return { language: "code_mixed", components: list, romanized };
}
