import { escapeRegExp, toLatinDigits } from "./text";

/** Cardinal number words in English, romanised Hindi/Bengali and native scripts. */
export const NUMBER_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  hundred: 100,
  dozen: 12,
  // Romanised Hindi
  ek: 1,
  teen: 3,
  chaar: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  chah: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  pandrah: 15,
  bees: 20,
  tees: 30,
  chalis: 40,
  pachas: 50,
  sau: 100,
  // Romanised Bengali
  dui: 2,
  tin: 3,
  char: 4,
  choy: 6,
  chhoy: 6,
  sat: 7,
  aat: 8,
  noy: 9,
  dosh: 10,
  egaro: 11,
  baro: 12,
  kuri: 20,
  pnach: 5,
  // Devanagari
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  बीस: 20,
  // Bengali
  একটি: 1,
  একটা: 1,
  ekta: 1,
  এক: 1,
  দুই: 2,
  তিন: 3,
  চার: 4,
  পাঁচ: 5,
  ছয়: 6,
  সাত: 7,
  আট: 8,
  নয়: 9,
  দশ: 10,
  বিশ: 20,
};

/** "do" (Hindi two) is only accepted directly before a people noun, which the callers enforce. */
const AMBIGUOUS_WORDS: Readonly<Record<string, number>> = { do: 2, ekjon: 1, একজন: 1 };

const ALL_WORDS: Readonly<Record<string, number>> = { ...NUMBER_WORDS, ...AMBIGUOUS_WORDS };

const WORD_ALTERNATION = Object.keys(ALL_WORDS)
  .sort((a, b) => b.length - a.length)
  .map(escapeRegExp)
  .join("|");

/** Regex source matching one numeral (any script) or number word. */
export const NUMERAL_SOURCE = `(?:\\d{1,5}|[০-৯]{1,5}|[०-९]{1,5}|${WORD_ALTERNATION})`;

/** Parses a numeral token produced by NUMERAL_SOURCE. Returns null for anything else. */
export function parseNumeral(token: string): number | null {
  const trimmed = token.trim().toLowerCase();
  const latin = toLatinDigits(trimmed);
  if (/^\d+$/.test(latin)) {
    const value = Number.parseInt(latin, 10);
    return Number.isFinite(value) ? value : null;
  }
  return ALL_WORDS[trimmed] ?? null;
}

/** True when `evidence` literally contains the number `value` as digits (any script) or as a word. */
export function evidenceContainsNumber(evidence: string, value: number): boolean {
  const latin = toLatinDigits(evidence.toLowerCase());
  const digitMatches = latin.match(/\d+/g) ?? [];
  if (digitMatches.some((d) => Number.parseInt(d, 10) === value)) return true;
  const words = latin.match(/[\p{L}\p{M}]+/gu) ?? [];
  return words.some((word) => ALL_WORDS[word] === value);
}
