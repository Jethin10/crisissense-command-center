const BENGALI_ZERO = 0x09e6;
const DEVANAGARI_ZERO = 0x0966;

/** Converts Bengali (০-৯) and Devanagari (०-९) digits to ASCII digits. */
export function toLatinDigits(input: string): string {
  return input.replace(/[০-৯०-९]/g, (digit) => {
    const code = digit.charCodeAt(0);
    const base = code >= BENGALI_ZERO && code <= BENGALI_ZERO + 9 ? BENGALI_ZERO : DEVANAGARI_ZERO;
    return String(code - base);
  });
}

/** Case/diacritic-stable form used for every comparison against untrusted text. */
export function normalizeForMatch(input: string): string {
  return toLatinDigits(input.normalize("NFC").toLowerCase()).replace(/\s+/g, " ").trim();
}

/** True when `needle` appears verbatim (case-insensitive, whitespace-normalised) in `haystack`. */
export function containsVerbatim(haystack: string, needle: string): boolean {
  const n = normalizeForMatch(needle);
  return n.length > 0 && normalizeForMatch(haystack).includes(n);
}

/** Classic Levenshtein distance, bounded for short tokens (used for gazetteer typo tolerance). */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost);
    }
    previous = current;
  }
  return previous[b.length] ?? Math.max(a.length, b.length);
}

/** Lower-cased word tokens in any script (Latin, Bengali, Devanagari). */
export function tokenize(input: string): string[] {
  return normalizeForMatch(input).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

/** Jaccard similarity of two token sets. */
export function jaccard(a: readonly string[], b: readonly string[]): number {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) if (setB.has(token)) intersection += 1;
  return intersection / (setA.size + setB.size - intersection);
}

/** Escapes a literal for use inside a RegExp. */
export function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Short, stable, non-cryptographic hash (FNV-1a) for ids and cache keys in pure code. */
export function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
