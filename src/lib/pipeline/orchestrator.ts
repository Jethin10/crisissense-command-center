import { randomUUID } from "node:crypto";
import type { Channel } from "@/lib/domain/schema";
import type { SecurityAssessment, StageTrace, TriagedReport, TriageResponse } from "@/lib/domain/types";
import { activeVersions } from "@/lib/prompts/registry";
import { detectInjection } from "@/lib/security/injection";
import { maskPii } from "@/lib/security/pii";
import { detectPrank } from "@/lib/security/prank";
import { sanitizeText } from "@/lib/security/sanitize";
import { AUDITOR_VERSION, auditReport } from "./auditor";
import { extractBatch, type ExtractorDeps } from "./extractor";
import { PRIORITIZER_VERSION, prioritize } from "./prioritizer";

export interface RawMessage {
  text: string;
  receivedAt?: string;
}

export interface OrchestratorDeps extends ExtractorDeps {
  idFactory?: () => string;
  now?: () => number;
}

interface Prepared {
  id: string;
  receivedAt: string;
  text: string;
  security: SecurityAssessment;
}

function prepare(message: RawMessage, id: string, now: number): Prepared {
  const clean = sanitizeText(message.text);
  const masked = maskPii(clean);
  const injection = detectInjection(clean);
  const prank = detectPrank(clean);
  return {
    id,
    receivedAt: message.receivedAt ?? new Date(now).toISOString(),
    text: masked.text,
    security: {
      injectionSuspected: injection.suspected,
      injectionSignals: injection.signals,
      prankSuspected: prank.suspected,
      prankSignals: prank.signals,
      piiRedactions: masked.redactions,
    },
  };
}

/**
 * Per-report pipeline: sanitise -> mask PII -> security screen -> Extractor -> Prioritizer -> Auditor.
 * (The auditor re-checks the extractor independently; any extra strip triggers a re-rank.)
 * The queue-level agents (Deduper, Planner, queue Auditor) run over the whole queue in `buildQueue`.
 */
export async function triageMessages(messages: readonly RawMessage[], channel: Channel, deps: OrchestratorDeps): Promise<TriageResponse> {
  const clock = deps.now ?? Date.now;
  const nextId = deps.idFactory ?? (() => `r-${randomUUID().slice(0, 8)}`);
  const started = clock();
  const prepared = messages.map((message) => prepare(message, nextId(), started)).filter((item) => item.text.length > 0);

  const extractStart = clock();
  const batch = await extractBatch(
    prepared.map(({ id, text }) => ({ id, text })),
    deps,
  );
  const extractMs = Math.round((clock() - extractStart) / Math.max(prepared.length, 1));
  const versions = activeVersions();

  const reports: TriagedReport[] = prepared.flatMap((item) => {
    const output = batch.outputs.get(item.id);
    if (!output) return [];
    const prioritizeStart = clock();
    let priority = prioritize({ extraction: output.extraction, text: item.text, engine: output.engine, security: item.security });
    const prioritizeMs = clock() - prioritizeStart;
    const auditStart = clock();
    const audit = auditReport({
      extraction: output.extraction,
      rulesExtraction: output.rulesExtraction,
      text: item.text,
      engine: output.engine,
      security: item.security,
      strippedByExtractor: output.stripped,
      gazetteerId: output.gazetteerId,
    });
    // Defence in depth: if the auditor had to strip anything the extractor let through, re-rank on the cleaned data.
    if (audit.violations > 0) {
      priority = prioritize({ extraction: audit.extraction, text: item.text, engine: output.engine, security: item.security });
    }
    const auditMs = clock() - auditStart;
    const trace: StageTrace[] = [
      {
        agent: "extractor",
        version: versions.extractor,
        durationMs: extractMs,
        note: output.engine === "gemini" ? `Gemini ${output.model ?? ""}`.trim() : "deterministic rule engine",
      },
      { agent: "prioritizer", version: PRIORITIZER_VERSION, durationMs: prioritizeMs, note: `${priority.level} (${priority.score}/100)` },
      {
        agent: "auditor",
        version: AUDITOR_VERSION,
        durationMs: auditMs,
        note: audit.needsVerification ? `${audit.verificationReasons.length} verification flag(s)` : "all invariants passed",
      },
    ];
    return [
      {
        id: item.id,
        receivedAt: item.receivedAt,
        channel,
        maskedText: item.text,
        extraction: audit.extraction,
        engine: output.engine,
        model: output.model,
        priority,
        needsVerification: audit.needsVerification,
        verificationReasons: audit.verificationReasons,
        security: item.security,
        audit: { strippedFields: audit.strippedFields, invariantsChecked: audit.invariantsChecked, violations: audit.violations },
        canonicalLocationId: audit.gazetteerId,
        coordinates: audit.coordinates,
        trace,
      },
    ];
  });

  return {
    reports,
    meta: {
      engine: batch.engine,
      model: batch.model,
      fallbackReason: batch.fallbackReason,
      promptVersions: versions,
      latencyMs: Math.round(clock() - started),
      cacheHits: batch.cacheHits,
    },
  };
}
