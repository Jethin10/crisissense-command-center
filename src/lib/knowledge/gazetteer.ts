import type { Coordinates } from "@/lib/domain/types";
import { editDistance, escapeRegExp, normalizeForMatch } from "@/lib/util/text";

export interface GazetteerEntry {
  id: string;
  name: string;
  district: "Purba Medinipur" | "South 24 Parganas";
  /** Latin spellings (lower-case) plus Bengali and Devanagari script names. */
  aliases: readonly string[];
  /** Approximate locality centroid - demo data, not survey grade. */
  coordinates: Coordinates;
}

/**
 * Local gazetteer for the Haldia / Purba Medinipur / Sundarbans coast.
 * Only places listed here can ever be plotted on the map: free-text locations stay text-only.
 */
export const GAZETTEER: readonly GazetteerEntry[] = [
  {
    id: "haldia",
    name: "Haldia",
    district: "Purba Medinipur",
    aliases: ["haldia", "holdia", "haldiya", "হলদিয়া", "हल्दिया"],
    coordinates: { lat: 22.0667, lng: 88.0698 },
  },
  {
    id: "haldia-dock",
    name: "Haldia Dock",
    district: "Purba Medinipur",
    aliases: ["haldia dock", "haldia port", "dock complex", "হলদিয়া বন্দর"],
    coordinates: { lat: 22.0291, lng: 88.0961 },
  },
  {
    id: "durgachak",
    name: "Durgachak",
    district: "Purba Medinipur",
    aliases: ["durgachak", "durgachawk", "দুর্গাচক", "दुर्गाचक"],
    coordinates: { lat: 22.0472, lng: 88.1047 },
  },
  {
    id: "sutahata",
    name: "Sutahata",
    district: "Purba Medinipur",
    aliases: ["sutahata", "sutahatta", "সুতাহাটা", "सुताहाटा"],
    coordinates: { lat: 22.1167, lng: 88.1333 },
  },
  {
    id: "brajalalchak",
    name: "Brajalalchak",
    district: "Purba Medinipur",
    aliases: ["brajalalchak", "brajlalchak", "ব্রজলালচক"],
    coordinates: { lat: 22.0389, lng: 88.0322 },
  },
  {
    id: "chaitanyapur",
    name: "Chaitanyapur",
    district: "Purba Medinipur",
    aliases: ["chaitanyapur", "chaitanpur", "চৈতন্যপুর", "चैतन्यपुर"],
    coordinates: { lat: 22.0833, lng: 88.15 },
  },
  {
    id: "basudebpur",
    name: "Basudebpur",
    district: "Purba Medinipur",
    aliases: ["basudebpur", "basudevpur", "বাসুদেবপুর"],
    coordinates: { lat: 22.0306, lng: 88.07 },
  },
  { id: "manjusree", name: "Manjusree", district: "Purba Medinipur", aliases: ["manjusree", "manjushree", "মঞ্জুশ্রী"], coordinates: { lat: 22.06, lng: 88.08 } },
  {
    id: "bhabanipur-haldia",
    name: "Bhabanipur (Haldia)",
    district: "Purba Medinipur",
    aliases: ["bhabanipur", "bhawanipur", "ভবানীপুর"],
    coordinates: { lat: 22.052, lng: 88.058 },
  },
  {
    id: "terapekhia",
    name: "Terapekhia",
    district: "Purba Medinipur",
    aliases: ["terapekhia", "terapekiya", "তেরপেখিয়া"],
    coordinates: { lat: 22.09, lng: 87.99 },
  },
  { id: "geonkhali", name: "Geonkhali", district: "Purba Medinipur", aliases: ["geonkhali", "geokhali", "গেঁওখালি"], coordinates: { lat: 22.2, lng: 88.05 } },
  {
    id: "mahishadal",
    name: "Mahishadal",
    district: "Purba Medinipur",
    aliases: ["mahishadal", "mahisadal", "মহিষাদল", "महिषादल"],
    coordinates: { lat: 22.1833, lng: 87.9833 },
  },
  {
    id: "nandigram",
    name: "Nandigram",
    district: "Purba Medinipur",
    aliases: ["nandigram", "nondigram", "নন্দীগ্রাম", "नंदीग्राम"],
    coordinates: { lat: 22.01, lng: 87.99 },
  },
  { id: "tamluk", name: "Tamluk", district: "Purba Medinipur", aliases: ["tamluk", "tamralipta", "তমলুক", "तमलुक"], coordinates: { lat: 22.3, lng: 87.9167 } },
  { id: "kolaghat", name: "Kolaghat", district: "Purba Medinipur", aliases: ["kolaghat", "কোলাঘাট", "कोलाघाट"], coordinates: { lat: 22.43, lng: 87.87 } },
  {
    id: "panskura",
    name: "Panskura",
    district: "Purba Medinipur",
    aliases: ["panskura", "panshkura", "পাঁশকুড়া", "पांसकुड़ा"],
    coordinates: { lat: 22.4, lng: 87.74 },
  },
  { id: "khejuri", name: "Khejuri", district: "Purba Medinipur", aliases: ["khejuri", "khejuree", "খেজুরি"], coordinates: { lat: 21.9, lng: 87.87 } },
  {
    id: "contai",
    name: "Contai (Kanthi)",
    district: "Purba Medinipur",
    aliases: ["contai", "kanthi", "kathi", "কাঁথি", "कांथी"],
    coordinates: { lat: 21.78, lng: 87.75 },
  },
  { id: "digha", name: "Digha", district: "Purba Medinipur", aliases: ["digha", "dighā", "দীঘা", "दीघा"], coordinates: { lat: 21.627, lng: 87.509 } },
  { id: "ramnagar", name: "Ramnagar", district: "Purba Medinipur", aliases: ["ramnagar", "রামনগর", "रामनगर"], coordinates: { lat: 21.7, lng: 87.6 } },
  { id: "egra", name: "Egra", district: "Purba Medinipur", aliases: ["egra", "এগরা"], coordinates: { lat: 21.9, lng: 87.53 } },
  { id: "moyna", name: "Moyna", district: "Purba Medinipur", aliases: ["moyna", "moina", "ময়না"], coordinates: { lat: 22.27, lng: 87.77 } },
  {
    id: "nandakumar",
    name: "Nandakumar",
    district: "Purba Medinipur",
    aliases: ["nandakumar", "nandkumar", "নন্দকুমার"],
    coordinates: { lat: 22.2, lng: 87.88 },
  },
  {
    id: "sagar-island",
    name: "Sagar Island",
    district: "South 24 Parganas",
    aliases: ["sagar island", "sagar dwip", "sagardwip", "gangasagar", "সাগরদ্বীপ", "गंगासागर"],
    coordinates: { lat: 21.65, lng: 88.08 },
  },
  {
    id: "kakdwip",
    name: "Kakdwip",
    district: "South 24 Parganas",
    aliases: ["kakdwip", "kakdweep", "কাকদ্বীপ", "काकद्वीप"],
    coordinates: { lat: 21.88, lng: 88.18 },
  },
  { id: "namkhana", name: "Namkhana", district: "South 24 Parganas", aliases: ["namkhana", "নামখানা"], coordinates: { lat: 21.77, lng: 88.23 } },
  { id: "gosaba", name: "Gosaba", district: "South 24 Parganas", aliases: ["gosaba", "গোসাবা", "गोसाबा"], coordinates: { lat: 22.16, lng: 88.8 } },
];

const BY_ID = new Map(GAZETTEER.map((entry) => [entry.id, entry]));

export interface GazetteerMatch {
  entry: GazetteerEntry;
  /** The exact substring of the source text that matched (verbatim evidence). */
  evidence: string;
  fuzzy: boolean;
}

const LATIN_ALIAS = /^[a-z][a-z ]*$/;

/** Exact alias match (word-bounded for Latin, substring for native scripts), longest alias first. */
function exactMatch(source: string): GazetteerMatch | null {
  const candidates = GAZETTEER.flatMap((entry) => entry.aliases.map((alias) => ({ entry, alias }))).sort((a, b) => b.alias.length - a.alias.length);
  for (const { entry, alias } of candidates) {
    const pattern = LATIN_ALIAS.test(alias)
      ? new RegExp(`(?<![\\p{L}])${escapeRegExp(alias).replace(/ /g, "\\s+")}(?![\\p{L}])`, "iu")
      : new RegExp(escapeRegExp(alias), "u");
    const found = pattern.exec(source);
    if (found) return { entry, evidence: found[0], fuzzy: false };
  }
  return null;
}

/** Real words that sit one edit away from a place name and must never fuzzy-match. */
const FUZZY_STOPWORDS = new Set(["contain", "contains", "haldi", "dighi", "tamluks"]);

/** Typo tolerance: a single edit between a 5+ letter Latin token and a 6+ letter alias (e.g. "Halda", "Sutahta"). */
function fuzzyMatch(source: string): GazetteerMatch | null {
  const tokens = source.match(/[A-Za-z]{5,}/g) ?? [];
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (FUZZY_STOPWORDS.has(lower)) continue;
    for (const entry of GAZETTEER) {
      const hit = entry.aliases.some((alias) => LATIN_ALIAS.test(alias) && !alias.includes(" ") && alias.length >= 6 && editDistance(lower, alias) === 1);
      if (hit) return { entry, evidence: token, fuzzy: true };
    }
  }
  return null;
}

/** Finds the first gazetteer place mentioned in the text. */
export function findGazetteerMatch(source: string): GazetteerMatch | null {
  return exactMatch(source) ?? fuzzyMatch(source);
}

/** Resolves a free-text location label (from the model or an operator edit) to a gazetteer entry. */
export function resolveLocation(label: string | null): GazetteerEntry | null {
  if (!label) return null;
  const normalized = normalizeForMatch(label);
  const direct = GAZETTEER.find((entry) => normalizeForMatch(entry.name) === normalized || entry.aliases.includes(normalized));
  return direct ?? findGazetteerMatch(label)?.entry ?? null;
}

export function getGazetteerEntry(id: string): GazetteerEntry | null {
  return BY_ID.get(id) ?? null;
}
