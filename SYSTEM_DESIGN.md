# System Design: CrisisSense Command

This document covers how a citizen message becomes a ranked, verified, explainable card; where the trust boundaries are; and how the system behaves when parts of it fail.

## 1. Goals and non-goals

| Goals                                                                                      | Non-goals                                                                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| Sort a flood of multilingual, noisy messages into an explainable priority queue in seconds | Replacing the human operator or dispatching anything                       |
| Never present a fact the message did not state                                             | Geocoding arbitrary addresses (only a vetted gazetteer is mapped)          |
| Keep working when the AI provider is slow, down, rate-limited or returns garbage           | Multi-tenant persistence (state is per operator browser in this prototype) |
| Make every AI decision auditable back to the source text                                   | Translating messages (the original wording is the evidence)                |

## 2. End-to-end flow

```mermaid
sequenceDiagram
  autonumber
  actor Op as Operator
  participant UI as Browser (React)
  participant API as POST /api/triage
  participant SEC as Security screen
  participant EX as Extractor
  participant GM as Gemini (cascade)
  participant PR as Prioritizer
  participant AU as Auditor
  participant Q as Queue agents (Deduper, Planner, queue Auditor)

  Op->>UI: paste / CSV / dictate / Simulate Night
  UI->>API: { channel, messages[] } (≤ 50, ≤ 100 kB)
  API->>API: rate limit (30/min/IP) + content-type + Zod
  API->>SEC: sanitise → mask PII → detect injection / prank
  SEC->>EX: masked text only
  EX->>GM: ≤ 8 reports per call, 4 calls in parallel, nonce-delimited, temperature 0, responseSchema
  alt Gemini OK and Zod-valid
    GM-->>EX: JSON results
    EX->>EX: evidence grounding gate (strip unsupported → null, cap confidence)
  else timeout / HTTP error / circuit open / invalid JSON / missing id
    EX->>EX: deterministic multilingual rule engine (per report)
  end
  EX->>PR: grounded extraction
  PR->>AU: score + reasons
  AU->>AU: re-ground independently, verification gate, gazetteer coordinates
  AU-->>API: TriagedReport (+ agent@version trace)
  API-->>UI: reports + meta (engine, model, fallbackReason, cacheHits)
  UI->>Q: buildQueue(reports, reviews) on every change
  Q-->>UI: incidents (merged), plan (suggestions), invariant check
  Op->>UI: Confirm / Edit / Reject (logged, re-planned instantly)
```

### Why the split between server and browser

- **Per-report agents** (Extractor, Prioritizer, Auditor) need the API key and must see raw text before masking, so they run on the server.
- **Queue agents** (Deduper, Planner, queue Auditor) depend on operator decisions (a rejection removes a report from merges and the plan; an edit can change a location and therefore a merge). They are pure functions over `(reports, reviews)` and run in the browser on every change. The same code also runs on the server inside the eval harness. This gives instant feedback, no server-side session state, and one implementation.

## 3. The five agents

```mermaid
flowchart TB
  subgraph PerReport["Per report (server)"]
    X["Extractor\nextractor@3.1.0\nGemini + Zod, or rule engine"] --> GR["Grounding gate\n(verbatim evidence, numbers in quotes)"]
    GR --> PZ["Prioritizer\nprioritizer@2.2.0\nscore + floor rules"]
    PZ --> AD["Auditor\nauditor@2.0.0\nre-ground + verification gate"]
    AD -- "auditor stripped more?" --> PZ2["re-rank on cleaned data"]
  end
  subgraph Queue["Whole queue (pure, browser + eval)"]
    D["Deduper\ndeduper@1.3.0"] --> PL["Planner\nplanner@1.1.0"] --> QA["Auditor (queue invariants)"]
  end
  AD --> D
```

### Extractor

- Input: sanitised, PII-masked text. Output: `Extraction` (see `src/lib/domain/schema.ts`).
- Gemini path: batch ≤ 8, structured output, Zod `LlmBatchSchema`. Results are cached by `sha256(promptVersion | models | text)`.
- Fallback path (`rules/`): script- and function-word language ID; gazetteer matching (Latin / Bengali / Devanagari aliases, one-edit typo tolerance with a stop-list); free-text locality patterns; headcounts only when tied to a people noun (`5 log`, `৬ জন`, `family of 4`); injury negation; hazard, life-threat and resource lexicons. Every value it emits carries the matched substring as evidence.
- A shadow rule-engine extraction always runs too, so the auditor can flag strong Gemini-vs-rules disagreement.

### Grounding gate (inside the Extractor, repeated by the Auditor)

For each claim: the evidence must occur verbatim (case- and whitespace-insensitive) in the masked source. A location value must be supported by its evidence (token containment or the same gazetteer entry, which is how a typo-corrected value is allowed). A number must literally occur in its evidence as digits in any script or as a number word. Anything unsupported becomes `null` / `unknown`, and confidence is capped at 0.5.

### Prioritizer

A transparent additive score (hazard base, life threats, injuries, headcount, vulnerable people, life-saving need) plus **ordered floor rules**, each with a human-readable reason:

1. Immediate threat (drowning, swept away, unconscious, under debris, labour, cardiac, snakebite, bleeding, live wire, oxygen failing) → **Critical**
2. Trapped or on a roof with rising water or fire → **Critical**
3. Missing person in water or storm → **Critical**
4. Trapped, on a roof, missing, or rising water → **High**
5. Injuries reported → **High**
6. Vulnerable people plus a water or medical hazard → **High**
7. Fire, embankment breach or collapse (unless "nobody hurt") → **High**
8. Any relief request, or help request plus hazard → **Medium**

Gemini's urgency can never lower the level (safety asymmetry). It can raise it fully only when it supplies a life-threat quote that survived grounding; an unsupported opinion moves the level by one step at most. It is ignored when injection is suspected. Animal-only "swept away" messages do not trigger the drowning floor.

### Deduper

`mergeable(a, b)` ⇔ both have grounded locations ∧ same gazetteer id (or identical normalised free-text place) ∧ compatible hazards (water hazards are compatible with each other) ∧ |Δt| ≤ 180 min ∧ at least one corroborating signal (same headcount **with the same hazard**, same life-threat type, or token Jaccard ≥ 0.35). Headcounts of merged reports take the **maximum**, never the sum, because duplicates describe the same people.

### Planner

Incidents are walked in priority order. Needs are sorted by life-saving tier, and each is served by the first unit type with stock, sized by `ceil(people / capacity)` and capped at 3 units per suggestion. One multi-role unit can cover several needs. Shortfalls appear as **unmet needs**. Output types use the literals `status: "suggested"` and `autoDispatch: false`.

### Auditor

- Per report: independent re-grounding, then seven verification reasons; coordinates only from the gazetteer and only for a grounded location.
- Per queue: no merge involving an unlocated report, no rejected report inside an incident, every suggestion suggestion-only and pointing at a live incident, no coordinates without a gazetteer id. Violations surface as an alert in the UI, and tests assert there are none.

## 4. Data model (three layers, kept separate)

| Layer                            | Where                                                                         | Mutable by         |
| -------------------------------- | ----------------------------------------------------------------------------- | ------------------ |
| Original message (PII-masked)    | `TriagedReport.maskedText`                                                    | nobody             |
| AI extraction + evidence + trace | `TriagedReport.extraction`, `.priority`, `.trace`                             | nobody after audit |
| Human decision                   | `reviews[reportId]` (`confirmed` / `edited` / `rejected`) + `AuditLogEntry[]` | operator only      |

The effective view (`effectiveReport`) overlays the human layer on the AI layer. The map, deduper and planner consume the effective view, so an operator correction propagates everywhere instantly while the original AI output stays inspectable.

## 5. Trust boundaries

```mermaid
flowchart LR
  C["Citizen text\n(untrusted)"] -->|sanitise, mask, screen| S["Server"]
  S -->|nonce-delimited data| G["Gemini\n(untrusted output)"]
  G -->|Zod + grounding| S
  S -->|masked JSON| B["Browser"]
  B -->|localStorage\n(untrusted on read: shape-checked)| B
```

Each arrow into a component is validated. Citizen text is never trusted as instructions, model output is never trusted as fact, and persisted browser state is never trusted as shape.

## 6. Failure modes

| Failure                                       | Detection                | Behaviour                                           | Operator sees                                |
| --------------------------------------------- | ------------------------ | --------------------------------------------------- | -------------------------------------------- |
| No API key                                    | config                   | rule engine                                         | "Offline rule engine" badge, fallback notice |
| Gemini timeout (12 s)                         | AbortController          | next model, then rule engine                        | fallback reason `timeout`                    |
| Gemini 4xx/5xx/429                            | HTTP status              | cascade, then rule engine; breaker counts           | `api_error`                                  |
| 3 consecutive failures                        | circuit breaker          | skip Gemini for 60 s                                | `circuit_open`                               |
| Malformed or schema-invalid JSON, missing ids | JSON.parse / Zod         | per-report fallback                                 | `invalid_output`                             |
| Hallucinated field                            | grounding gate + auditor | field → `null`, confidence ≤ 0.5, verification lane | "Unsupported fields removed"                 |
| Prompt injection                              | 13-rule detector         | verification lane, model urgency ignored            | "Embedded instructions detected"             |
| API unreachable from browser                  | fetch error / timeout    | text kept, retry offered                            | error alert                                  |
| localStorage unavailable or corrupted         | try/catch + shape guard  | in-memory queue                                     | nothing breaks                               |

## 7. Scaling notes (beyond the prototype)

- Move the rate limiter and LRU cache to Redis (the interfaces are already isolated in `RateLimiter` / `LruCache`).
- Persist reports and the audit log server-side (Postgres) with operator identity; the reducer's action log maps one-to-one to an append-only table.
- Stream ingestion (SMS / WhatsApp webhooks) can call the same `triageMessages()` with a different `channel`.
- Swap the gazetteer for a vetted geocoder, keeping the rule that only verified, resolvable places are mapped.
