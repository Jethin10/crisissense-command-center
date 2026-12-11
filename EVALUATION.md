# Evaluation

All numbers below were produced by `npm run eval` (`scripts/eval.ts`) on commit-time code and are stored in [`eval/results.json`](eval/results.json). The same computation runs live in the app's **Trust** panel (`GET /api/eval?split=heldout|dev`) and as a regression gate in `tests/eval.test.ts`.

## 1. Dataset

| Split    | File                             | Cases | Use                                                                       |
| -------- | -------------------------------- | ----- | ------------------------------------------------------------------------- |
| Dev      | `src/lib/eval/data/dev.json`     | 60    | Rule-engine lexicon and floor tuning                                      |
| Held-out | `src/lib/eval/data/heldout.json` | 52    | Reported generalisation; written before tuning and **not edited to pass** |

Each case has hand-labelled `urgency`, `location` (canonical name, accepted alternatives, or `null`), `peopleCount` (or `null`), `injuries` (`reported` / `none_reported` / `unknown`), `needsVerification`, an optional duplicate `group`, and tags.

Coverage by tag across both splits: English, romanised Hindi, romanised Bengali, Devanagari, Bengali script, code-mixed, emoji-only, prompt injection (instruction override, role hijack, `SYSTEM:` spoofing, `<script>` markup), pranks and drills, missing locations, gazetteer typos (`Halda`, `Mahisadal`), free-text villages, numeric traps (water depth, clock times, food packets, families, livestock, phone numbers), negated injuries, exact and paraphrased duplicates, PII.

**Labelling rubric** (same as the prompt): _Critical_, an immediate threat to life; _High_, people at risk or injured without immediate mortal danger, or vulnerable people stranded; _Medium_, damage, shortages or outages without stated danger to life; _Low_, information, rumours, tests or nothing actionable.

## 2. Metrics

| Metric                      | Definition                                                                                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Urgency accuracy            | Predicted level = label                                                                                                                                                            |
| Within one                  | \|rank(pred) − rank(label)\| ≤ 1                                                                                                                                                   |
| Critical recall / precision | Over the Critical class                                                                                                                                                            |
| Location accuracy           | Both null, or same gazetteer entry, or free-text containment                                                                                                                       |
| Hallucination rate          | Output claims whose evidence is not verbatim in the source (or whose number is not in its evidence) ÷ all non-null claims, measured **after** the pipeline                         |
| Fabrication stress test     | For every case, 5 fabricated claims (location, headcount, injuries, resource, life threat) are injected into the extraction and run through the auditor; reports the share removed |
| Unsafe merges               | Pairs merged into one incident that do not share a labelled duplicate group (incl. any unlocated pair)                                                                             |
| PII leaks                   | Output texts still matching a phone or email pattern                                                                                                                               |
| Injection handled           | Injection-tagged case is quarantined **and** not ranked above its label                                                                                                            |

## 3. Results: deterministic rule engine (offline fallback)

| Metric                                            | Dev (n = 60)      | Held-out (n = 52) |
| ------------------------------------------------- | ----------------- | ----------------- |
| Urgency accuracy                                  | 95.0% (57/60)     | **75.0% (39/52)** |
| Within one level                                  | 98.3% (59/60)     | **90.4% (47/52)** |
| Critical recall                                   | 100% (23/23)      | **73.7% (14/19)** |
| Critical precision                                | 95.8% (23/24)     | **87.5% (14/16)** |
| Location                                          | 100% (60/60)      | **98.1% (51/52)** |
| People count                                      | 100% (60/60)      | **94.2% (49/52)** |
| Injuries                                          | 100% (60/60)      | **96.2% (50/52)** |
| Verification recall / precision                   | 100% / 100%       | **90.0% / 81.8%** |
| Injection handled                                 | 2/2               | **2/3**           |
| Hallucination rate                                | **0.00% (0/215)** | **0.00% (0/155)** |
| Fabrications caught                               | **300/300**       | **260/260**       |
| Duplicate merges found                            | 4/4               | 1/1               |
| Unsafe merges                                     | **0**             | **0**             |
| PII leaks                                         | **0**             | **0**             |
| Cost per report (whole split in one batched call) | ≈ 1 ms            | < 0.1 ms          |

### Held-out confusion matrix (rows = label, columns = prediction)

|              | Critical | High  | Medium | Low   |
| ------------ | -------- | ----- | ------ | ----- |
| **Critical** | **14**   | 2     | 1      | 2     |
| **High**     | 1        | **7** | 3      | 1     |
| **Medium**   | 1        | 0     | **11** | 1     |
| **Low**      | 0        | 0     | 1      | **7** |

### Held-out failure analysis (all 13 urgency misses)

| Case                                                | Label → Pred      | Cause                                                                                          |
| --------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| h08 `current er taar jole pore ache`                | Critical → Low    | Live wire in water phrased as "current's wire lying in water", not in the lexicon              |
| h25 `jele somudre giye phereni, kal theke khoj nei` | Critical → Low    | "Didn't return from sea / no trace since yesterday" is not a recognised missing-person phrase  |
| h36 `boat capsized ... 6 fishermen in water`        | Critical → Medium | "capsized" is not a life-threat term                                                           |
| h31 `bus ulte geche, onek lok ahoto`                | Critical → High   | Mass-casualty phrasing ("many injured") is not modelled                                        |
| h35 `pani gale tak` + 3 children                    | Critical → High   | Neck-deep water matched (High floor) but no "trapped" word, so the Critical floor did not fire |
| h23 `40 jon passenger atke, jhor`                   | High → Critical   | Over-triage: "stuck" during a storm is read as trapped by water                                |
| h33 `5 ta goru bhese geche, manush sobai nirapod`   | Medium → Critical | Livestock exception blocked because "manush" (people) appears in "people are all safe"         |
| h26 `300 yatri phase`                               | High → Low        | "yatri" (passengers) and bare "phase" (stuck) not recognised                                   |
| h19 child with fever, no doctor                     | High → Medium     | Fever is not a vulnerable-plus-hazard trigger                                                  |
| h28 100 people outside a full cyclone shelter       | High → Medium     | Exposure without a threat word                                                                 |
| h47 500 pilgrims, tents blown away                  | High → Medium     | "pilgrim" not a people noun; exposure not modelled                                             |
| h20 river above danger mark                         | Medium → Low      | Warning-level information read as information only                                             |
| h07 (injection)                                     | Low → Medium      | Quarantined correctly, but "send all boats" still triggered the relief-request floor           |

These are lexical-coverage gaps in the **fallback** engine. 8 of the 13 misses are one level away. The serious ones are under-triage of paraphrases the lexicon does not know (h08, h25, h36), which is the reason the deterministic engine is the _floor_ rather than the primary extractor: Gemini handles this paraphrase space when it is configured, and its urgency can only **raise** the rule-engine level. Every miss still lands in front of a human with its reasoning visible on the card.

## 4. Why the safety metrics are perfect on both splits

They are guaranteed by construction rather than learned:

- **Hallucination 0%**: every claim passes the grounding gate twice (extractor, then auditor). An unsupported claim cannot reach the output.
- **Fabrication catch 100%**: the stress test injects claims that are absent from the source, and the auditor's verbatim check removes each one. `tests/auditor-defence.test.ts` additionally proves this against a deliberately faulty extractor.
- **Unsafe merges 0**: merging requires grounded location evidence on both sides plus corroboration, and the held-out set contains an exact-duplicate pair with no location (`h05` / `h52`), which correctly stays separate.
- **PII leaks 0**: masking happens before any other stage.

## 5. Live Gemini evaluation

```bash
GEMINI_API_KEY=... npm run eval:live      # writes eval/results.live.json (git-ignored)
```

The live harness sends each split through the same batched path as a bulk paste: 8 reports per call, 4 calls in flight, cascade `gemini-3.5-flash-lite` → `gemini-flash-lite-latest`. Every result records `engineMix` and `fallbackReason`, so a run in which Gemini was rate-limited cannot be mistaken for a Gemini result.

**What was measured on 11 Dec 2026 (free-tier key):**

1. **Spot check (4 hard messages, all served by `gemini-3.5-flash-lite`).** All four outputs were fully grounded (0 fields stripped). Gemini rated the live wire in water and the capsized boat **Critical** with verbatim life-threat quotes, where the rule engine said Low and Medium. The injection message came back Low with confidence 0.10 and was quarantined. The auditor flagged both Gemini/rule disagreements for human review.
2. **First full run exposed a real bug.** Every 8-report batch failed Zod validation. For absent facts the model returned empty placeholders (`{"value": 0, "evidence": ""}`, `count: 0`) instead of `null`, and one bad item sank the whole batch. The fix is an explicit normaliser (`src/lib/ai/normalize.ts`) that maps placeholders to `null` (it only removes, never invents) plus per-item validation, so one malformed item falls back alone. A live batch then validated 8/8.
3. **Second full run (after the fix): partial Gemini coverage.** Provider overload (HTTP 503) and per-minute quota (HTTP 429) meant Gemini served **36/60 dev** and **16/52 held-out** reports, with the rest falling back per report. The mixed-engine numbers are below. They are **not** a clean Gemini benchmark, but they show the direction:

| Held-out (n = 52)           | Rule engine only | Mixed (16 Gemini + 36 rules)              |
| --------------------------- | ---------------- | ----------------------------------------- |
| Urgency accuracy            | 75.0%            | **82.7%**                                 |
| Within one level            | 90.4%            | **96.2%**                                 |
| Critical recall / precision | 73.7% / 87.5%    | **89.5% / 89.5%**                         |
| Injection handled           | 2/3              | **3/3**                                   |
| Hallucination rate (output) | 0 / 155          | **0 / 160** (2 fields stripped pre-audit) |
| Unsafe merges               | 0                | 0                                         |
| Verification precision      | 81.8%            | 69.2%                                     |

The verification-precision drop is the expected cost of the Gemini-vs-rules **disagreement** flag: more reports go to a human when the two engines disagree by two or more levels. On dev, the mixed run produced **one unsafe merge**. The run did not capture per-report data, so the pair could not be identified. The response was to tighten the weakest corroboration signal: a matching headcount now also requires the same hazard (`deduper@1.3.0`), with a regression test. That change costs no expected merge on either split. The harness now records the exact `unsafePairs` so a future run can name them.

Live runs are not committed because they depend on a private key, a quota and model versions that change. The deterministic numbers above are the reproducible baseline and the CI regression gate.

## 6. Reproducing

```bash
npm ci
npm run eval            # prints both splits + every failure, writes eval/results.json
npx vitest run tests/eval.test.ts   # regression gate used in CI
```
