import { describe, expect, it } from "vitest";
import { detectLanguage } from "@/lib/pipeline/language";

describe("detectLanguage", () => {
  it("detects Bengali script", () => expect(detectLanguage("হলদিয়ায় জল ঢুকেছে").language).toBe("bengali"));
  it("detects Devanagari Hindi", () => expect(detectLanguage("हल्दिया में पानी भर गया").language).toBe("hindi"));
  it("detects romanised Hindi", () => {
    const result = detectLanguage("Sutahata mein paani bhar gaya hai, 5 log phase hue hain");
    expect(result).toMatchObject({ language: "hindi", romanized: true });
  });
  it("detects romanised Bengali", () => expect(detectLanguage("Haldia te jol barche, amra atke achi, taratari nouka pathan").language).toBe("bengali"));
  it("detects English", () => expect(detectLanguage("Please help, we are trapped and water is rising near the school").language).toBe("english"));
  it("detects code-mixing", () => {
    const result = detectLanguage("Please help us, water is rising in the house, amra 6 jon atke achi, kichu khabar nei");
    expect(result.language).toBe("code_mixed");
    expect(result.components).toEqual(expect.arrayContaining(["english", "bengali"]));
  });
  it("returns unknown for emoji-only text", () => expect(detectLanguage("🙏🙏😭").language).toBe("unknown"));
});
