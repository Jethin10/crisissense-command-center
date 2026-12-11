import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiRequestError, postTriage } from "@/lib/client/api";
import { messagesFromCsv, parseCsv, splitBulk } from "@/lib/client/csv";
import { highlightEvidence } from "@/lib/client/highlight";
import { verifiedMapPoints } from "@/lib/client/mapPoints";
import { INITIAL_QUEUE, isQueueState, queueReducer } from "@/lib/client/queueReducer";
import { readStorage, removeStorage, writeStorage } from "@/lib/client/storage";
import type { TriageResponse } from "@/lib/domain/types";
import { LOCALES, translate } from "@/lib/i18n";
import { bn } from "@/lib/i18n/bn";
import { en } from "@/lib/i18n/en";
import { hi } from "@/lib/i18n/hi";
import { simulatedClock, NIGHT_SCRIPT } from "@/lib/simulation/nightScript";
import { triageOne } from "./fixtures";

describe("CSV and bulk parsing", () => {
  it("parses quoted fields, escaped quotes and CRLF", () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\nd,e,f\n')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["d", "e", "f"],
    ]);
  });
  it("uses a message-like header column, else the first column, and caps rows", () => {
    expect(messagesFromCsv("id,message\n1,flood at Haldia\n2,\n3,help")).toEqual(["flood at Haldia", "help"]);
    expect(messagesFromCsv("﻿first msg,x\nsecond msg,y")).toEqual(["first msg", "second msg"]);
    expect(messagesFromCsv(Array.from({ length: 80 }, (_, i) => `m${i}`).join("\n"))).toHaveLength(50);
    expect(messagesFromCsv("")).toEqual([]);
  });
  it("splits bulk paste on lines", () => {
    expect(splitBulk("a\n\n  b  \r\nc")).toEqual(["a", "b", "c"]);
  });
});

describe("highlightEvidence", () => {
  it("marks evidence spans case-insensitively without overlaps", () => {
    const segments = highlightEvidence("Sutahata mein 5 log", [
      { quote: "sutahata", label: "location" },
      { quote: "5 log", label: "people" },
      { quote: "5", label: "overlap" },
      { quote: "absent", label: "x" },
      { quote: " ", label: "blank" },
    ]);
    expect(segments).toEqual([
      { text: "Sutahata", label: "location" },
      { text: " mein ", label: null },
      { text: "5 log", label: "people" },
    ]);
  });

  it("keeps Bengali vowel signs inside the highlight instead of orphaning them", () => {
    const segments = highlightEvidence("হলদিয়া বন্দরের কাছে", [{ quote: "হলদিয়া বন্দর", label: "location" }]);
    expect(segments[0]).toEqual({ text: "হলদিয়া বন্দরে", label: "location" });
    expect(segments[1]?.text.startsWith("র")).toBe(true);
  });
});

describe("storage helpers", () => {
  it("round-trips valid data and rejects invalid shapes", () => {
    writeStorage("k", { a: 1 });
    expect(readStorage("k", (v): v is { a: number } => typeof v === "object" && v !== null && "a" in v)).toEqual({ a: 1 });
    expect(readStorage("k", (v): v is string => typeof v === "string")).toBeNull();
    removeStorage("k");
    expect(readStorage("k", (_v): _v is unknown => true)).toBeNull();
    window.localStorage.setItem("bad", "{oops");
    expect(readStorage("bad", (_v): _v is unknown => true)).toBeNull();
  });
  it("never throws when storage is unavailable", () => {
    const spy = vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => writeStorage("k", 1)).not.toThrow();
    spy.mockRestore();
    const remove = vi.spyOn(window.localStorage, "removeItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(() => removeStorage("k")).not.toThrow();
    remove.mockRestore();
  });
});

describe("queueReducer and verified map", () => {
  it("ingests, reviews, edits, rejects, restores and logs every human decision", async () => {
    const report = await triageOne("Sutahata mein 5 log phase hue hain");
    const response: TriageResponse = {
      reports: [report],
      meta: { engine: "rules", model: null, fallbackReason: null, promptVersions: {} as TriageResponse["meta"]["promptVersions"], latencyMs: 1, cacheHits: 0 },
    };
    let state = queueReducer(INITIAL_QUEUE, { type: "ingest", response, at: "t0" });
    state = queueReducer(state, { type: "ingest", response, at: "t1" });
    expect(state.reports).toHaveLength(1);
    expect(verifiedMapPoints(state.reports, state.reviews)).toEqual([]);

    state = queueReducer(state, { type: "confirm", id: report.id, at: "t2" });
    expect(verifiedMapPoints(state.reports, state.reviews)).toEqual([expect.objectContaining({ label: "Sutahata", lat: 22.1167 })]);

    state = queueReducer(state, { type: "edit", id: report.id, at: "t3", edit: { location: "Tamluk", peopleCount: 7, priority: "high", note: "called back" } });
    expect(verifiedMapPoints(state.reports, state.reviews)[0]).toMatchObject({ label: "Tamluk", people: 7, priority: "high" });
    expect(state.log[0]?.detail).toMatch(/Sutahata \/ 5 \/ high -> Tamluk \/ 7 \/ high · note: called back/);

    state = queueReducer(state, { type: "reject", id: report.id, at: "t4" });
    expect(verifiedMapPoints(state.reports, state.reviews)).toEqual([]);
    state = queueReducer(state, { type: "restore", id: report.id, at: "t5" });
    expect(state.reviews[report.id]).toBeUndefined();
    expect(state.log.map((entry) => entry.action)).toEqual(["restored", "rejected", "edited", "confirmed", "ingested"]);

    expect(queueReducer(state, { type: "clear" })).toEqual(INITIAL_QUEUE);
    expect(queueReducer(INITIAL_QUEUE, { type: "hydrate", state })).toBe(state);
  });
  it("validates persisted state shape", () => {
    expect(isQueueState(INITIAL_QUEUE)).toBe(true);
    expect(isQueueState({ reports: "x" })).toBe(false);
    expect(isQueueState(null)).toBe(false);
  });
  it("does not plot verified reports whose location is not in the gazetteer", async () => {
    const report = await triageOne("Kalinagar village flooded, need food");
    expect(verifiedMapPoints([report], { [report.id]: { status: "confirmed", edit: null, updatedAt: null } })).toEqual([]);
  });
});

describe("i18n", () => {
  it("has every English key translated in Hindi and Bengali", () => {
    for (const dict of [hi, bn]) {
      expect(Object.keys(dict).sort()).toEqual(Object.keys(en).sort());
      for (const value of Object.values(dict)) expect(value.trim()).not.toBe("");
    }
    expect(LOCALES).toEqual(["en", "hi", "bn"]);
  });
  it("interpolates parameters and leaves unknown placeholders", () => {
    expect(translate("en", "csvLoaded", { count: 3 })).toBe("3 messages loaded from CSV");
    expect(translate("bn", "mergedReports", { count: 2 })).toBe("2টি রিপোর্ট একত্রিত");
    expect(translate("en", "csvLoaded")).toBe("{count} messages loaded from CSV");
  });
});

describe("night script", () => {
  it("is chronological and formats a simulated clock", () => {
    const offsets = NIGHT_SCRIPT.map((event) => event.offsetMinutes);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(simulatedClock(0)).toBe("20:00");
    expect(simulatedClock(245)).toBe("00:05");
  });
});

describe("postTriage", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("returns the parsed response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ reports: [], meta: {} }))),
    );
    await expect(postTriage([{ text: "x" }], "text")).resolves.toEqual({ reports: [], meta: {} });
  });
  it("surfaces API error messages, network errors and timeouts as ApiRequestError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: { message: "slow down" } }), { status: 429 })),
    );
    await expect(postTriage([{ text: "x" }], "text")).rejects.toMatchObject({ message: "slow down", status: 429 });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 500 })),
    );
    await expect(postTriage([{ text: "x" }], "text")).rejects.toMatchObject({ message: "HTTP 500" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    );
    await expect(postTriage([{ text: "x" }], "text")).rejects.toBeInstanceOf(ApiRequestError);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_r, reject) => init.signal?.addEventListener("abort", () => reject(Object.assign(new Error("a"), { name: "AbortError" })))),
      ),
    );
    await expect(postTriage([{ text: "x" }], "text", 10)).rejects.toMatchObject({ message: "timed out" });
  });
});
