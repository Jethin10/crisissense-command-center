import { describe, expect, it } from "vitest";
import { findGazetteerMatch, getGazetteerEntry, resolveLocation } from "@/lib/knowledge/gazetteer";
import { extractWithRules } from "@/lib/pipeline/rules";
import { extractLocation } from "@/lib/pipeline/rules/location";
import { extractInjuries, extractPeopleCount } from "@/lib/pipeline/rules/people";
import { detectHazard, detectLifeThreats, detectResources } from "@/lib/pipeline/rules/signals";
import { evidenceContainsNumber, parseNumeral } from "@/lib/util/numbers";
import { editDistance, jaccard, toLatinDigits } from "@/lib/util/text";

describe("gazetteer", () => {
  it("matches Latin, Bengali and Devanagari aliases with verbatim evidence", () => {
    expect(findGazetteerMatch("pani in Sutahata")).toMatchObject({ entry: { id: "sutahata" }, evidence: "Sutahata", fuzzy: false });
    expect(findGazetteerMatch("হলদিয়া বন্দরের কাছে")?.entry.id).toBe("haldia-dock");
    expect(findGazetteerMatch("हल्दिया में")?.entry.id).toBe("haldia");
  });
  it("tolerates a one-letter typo but never matches real words", () => {
    expect(findGazetteerMatch("Halda port area")).toMatchObject({ entry: { id: "haldia" }, evidence: "Halda", fuzzy: true });
    expect(findGazetteerMatch("boxes contain food")).toBeNull();
  });
  it("resolves free-text labels and ids", () => {
    expect(resolveLocation("Contai (Kanthi)")?.id).toBe("contai");
    expect(resolveLocation("kanthi")?.id).toBe("contai");
    expect(resolveLocation(null)).toBeNull();
    expect(resolveLocation("Atlantis")).toBeNull();
    expect(getGazetteerEntry("nope")).toBeNull();
  });
});

describe("extractLocation", () => {
  it("returns null when no place is named - never guesses", () => {
    expect(extractLocation("please help we are on the roof")).toEqual({ location: null, gazetteerId: null });
  });
  it("captures free-text localities without coordinates", () => {
    expect(extractLocation("Kalinagar village needs food").location?.value).toBe("Kalinagar village");
    expect(extractLocation("Amader gram Kalinagar e biddut nei").location?.value).toBe("Kalinagar");
    expect(extractLocation("boat capsized near Nayachar island").location?.value).toBe("Nayachar");
    expect(extractLocation("send boats to Ward 7").location).toEqual({ value: "Ward 7", evidence: "Ward 7" });
  });
  it("captures native-script localities", () => {
    expect(extractLocation("রামপুর গ্রাম ডুবে গেছে").location?.value).toContain("গ্রাম");
  });
  it("prefers the gazetteer when a known place is present", () => {
    expect(extractLocation("near Durgachak market")).toMatchObject({ gazetteerId: "durgachak" });
  });
});

describe("extractPeopleCount", () => {
  it.each([
    ["5 log chhat pe", 5],
    ["amra 6 jon atke achi", 6],
    ["family of 4, nobody injured", 4],
    ["২০ জন মানুষ আটকে", 20],
    ["दो बच्चे घायल", 2],
    ["paanch log phase", 5],
    ["ekjon chapa poreche", 1],
    ["5 people incl 2 children", 5],
  ])("reads %s as %i", (text, expected) => {
    expect(extractPeopleCount(text)?.value).toBe(expected);
  });
  it.each(["water 4 feet in house", "3 baje se bijli nahi", "50 food packets", "ward 9 road", "many people stuck", "call [PHONE]"])(
    "ignores non-headcount numbers in %s",
    (text) => {
      expect(extractPeopleCount(text)).toBeNull();
    },
  );
});

describe("extractInjuries", () => {
  it("handles negation in three languages", () => {
    expect(extractInjuries("nobody injured").status).toBe("none_reported");
    expect(extractInjuries("keu ahoto hoyni").status).toBe("none_reported");
    expect(extractInjuries("कोई घायल नहीं").status).toBe("none_reported");
  });
  it("captures counts and mentions", () => {
    expect(extractInjuries("3 jon ahoto, rokto porche")).toMatchObject({ status: "reported", count: 3 });
    expect(extractInjuries("old man broke his leg")).toMatchObject({ status: "reported", count: null });
    expect(extractInjuries("water rising").status).toBe("unknown");
  });
});

describe("signals", () => {
  it("picks the most specific hazard", () => {
    expect(detectHazard("bandh tute geche, jol dhukche").hazard).toBe("embankment_breach");
    expect(detectHazard("dokane agun").hazard).toBe("fire");
    expect(detectHazard("4 feet water in our house").hazard).toBe("flood");
    expect(detectHazard("all fine").hazard).toBe("unknown");
  });
  it("detects life threats with evidence", () => {
    const ids = detectLifeThreats("5 log chhat pe phase hue hain, paani badh raha hai").map((threat) => threat.id);
    expect(ids).toEqual(expect.arrayContaining(["trapped", "on_roof", "rising_water"]));
  });
  it("derives grounded resources from explicit requests and threats", () => {
    const text = "amra atke achi, khabar nei";
    const resources = detectResources(text, detectLifeThreats(text), detectHazard(text));
    expect(resources.map((r) => r.type)).toEqual(expect.arrayContaining(["food", "search_rescue"]));
    for (const resource of resources) expect(text.toLowerCase()).toContain(resource.evidence.toLowerCase());
  });
});

describe("extractWithRules", () => {
  it("produces a schema-complete extraction with evidence for every value", () => {
    const { extraction, gazetteerId } = extractWithRules("Haldia te jol barche, amra 6 jon atke achi, ekjon ahoto. nouka pathan");
    expect(gazetteerId).toBe("haldia");
    expect(extraction).toMatchObject({ language: "bengali", hazard: "flood", urgency: "critical", peopleCount: { value: 6 } });
    expect(extraction.injuries.status).toBe("reported");
    expect(extraction.confidence).toBeGreaterThan(0.6);
  });
  it("gives low confidence and prank flag to jokes", () => {
    const { extraction } = extractWithRules("lol aliens 😂😂 just kidding");
    expect(extraction.possiblePrank).toBe(true);
    expect(extraction.confidence).toBeLessThan(0.6);
  });
});

describe("text and number utilities", () => {
  it("converts native digits and parses numerals", () => {
    expect(toLatinDigits("৫ জন ३ लोग")).toBe("5 জন 3 लोग");
    expect(parseNumeral("পাঁচ")).toBe(5);
    expect(parseNumeral("12")).toBe(12);
    expect(parseNumeral("many")).toBeNull();
  });
  it("checks numbers inside evidence", () => {
    expect(evidenceContainsNumber("paanch log", 5)).toBe(true);
    expect(evidenceContainsNumber("৫ জন", 5)).toBe(true);
    expect(evidenceContainsNumber("5 log", 6)).toBe(false);
  });
  it("computes edit distance and jaccard", () => {
    expect(editDistance("halda", "haldia")).toBe(1);
    expect(editDistance("", "abc")).toBe(3);
    expect(jaccard(["a", "b"], ["b", "c"])).toBeCloseTo(1 / 3);
    expect(jaccard([], [])).toBe(0);
  });
});
