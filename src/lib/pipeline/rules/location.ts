import type { GroundedLocation } from "@/lib/domain/schema";
import { findGazetteerMatch } from "@/lib/knowledge/gazetteer";

/** Capitalised words that are never place names even after a preposition. */
const NOT_PLACES = new Set([
  "i",
  "we",
  "the",
  "please",
  "help",
  "my",
  "our",
  "us",
  "me",
  "you",
  "god",
  "sir",
  "madam",
  "urgent",
  "sos",
  "water",
  "flood",
  "night",
  "morning",
  "evening",
  "today",
  "now",
  "here",
  "there",
  "home",
  "house",
  "roof",
  "ndrf",
  "sdrf",
  "it",
  "this",
  "that",
  "all",
  "every",
  "my house",
  "a",
  "an",
  "ambulance",
  "hospital",
  "danger",
  "risk",
]);

const PREPOSITION_PLACE = /\b(?:near|at|in|opposite|behind|beside|from|of)\s+((?:[A-Z][a-z]{2,})(?:\s+[A-Z][a-z]{2,}){0,2})/g;
const SUFFIX_PLACE =
  /\b((?:[A-Za-z]{3,}\s){0,1}[A-Za-z]{3,})\s+(village|gaon|gaw|gram|para|pally|palli|bazar|bazaar|market|colony|road|more|ghat|block|mouza|panchayat|school|camp)\b/gi;
const PREFIX_PLACE = /\b(?:village|gram|gaon|gaanv|para|mohalla)\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)/g;
const WARD = /\bward\s*(?:no\.?|number|#)?\s*(\d{1,3})\b/i;
const NATIVE_SUFFIX_PLACE = /([ঀ-৿]{2,})\s?(গ্রাম|পাড়া|বাজার|মোড়|ঘাট)|([ऀ-ॿ]{2,})\s?(गांव|गाँव|बाजार|बाज़ार|घाट)/u;

const SUFFIX_STOP = new Set([
  "amader",
  "amar",
  "hamara",
  "hamare",
  "mera",
  "the",
  "our",
  "my",
  "this",
  "that",
  "near",
  "big",
  "small",
  "main",
  "local",
  "relief",
  "your",
  "his",
  "her",
  "their",
  "same",
  "to",
  "in",
  "at",
]);

function prepositionPlace(text: string): GroundedLocation | null {
  for (const match of text.matchAll(PREPOSITION_PLACE)) {
    const candidate = match[1];
    if (candidate && !NOT_PLACES.has(candidate.toLowerCase()) && !NOT_PLACES.has(candidate.split(" ")[0]?.toLowerCase() ?? "")) {
      return { value: candidate, evidence: candidate };
    }
  }
  return null;
}

function suffixPlace(text: string): GroundedLocation | null {
  for (const match of text.matchAll(SUFFIX_PLACE)) {
    const words = (match[1] ?? "").split(" ").filter((word) => !SUFFIX_STOP.has(word.toLowerCase()));
    if (words.length === 0) continue;
    const evidence = `${words.join(" ")} ${match[2] ?? ""}`.trim();
    if (text.includes(evidence)) return { value: evidence, evidence };
  }
  return null;
}

/**
 * Location extraction. Order of trust: gazetteer place (can be mapped) > native-script or
 * suffixed locality ("Kalinagar village") > capitalised name after a preposition > ward number.
 * Returns null when nothing in the text names a place - the location is never guessed.
 */
export function extractLocation(text: string): { location: GroundedLocation | null; gazetteerId: string | null } {
  const gazetteer = findGazetteerMatch(text);
  if (gazetteer) {
    return { location: { value: gazetteer.entry.name, evidence: gazetteer.evidence }, gazetteerId: gazetteer.entry.id };
  }
  const native = NATIVE_SUFFIX_PLACE.exec(text);
  if (native) {
    return { location: { value: native[0], evidence: native[0] }, gazetteerId: null };
  }
  const prefixed = PREFIX_PLACE.exec(text);
  PREFIX_PLACE.lastIndex = 0;
  if (prefixed?.[1]) return { location: { value: prefixed[1], evidence: prefixed[1] }, gazetteerId: null };
  const suffixed = suffixPlace(text) ?? prepositionPlace(text);
  if (suffixed) return { location: suffixed, gazetteerId: null };
  const ward = WARD.exec(text);
  if (ward) return { location: { value: `Ward ${ward[1] ?? ""}`.trim(), evidence: ward[0] }, gazetteerId: null };
  return { location: null, gazetteerId: null };
}
