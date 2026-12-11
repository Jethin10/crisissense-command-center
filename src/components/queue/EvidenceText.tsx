"use client";

import { highlightEvidence, type EvidenceSpan } from "@/lib/client/highlight";
import type { Extraction } from "@/lib/domain/schema";

export function evidenceSpans(extraction: Extraction): EvidenceSpan[] {
  const spans: EvidenceSpan[] = [];
  if (extraction.location) spans.push({ quote: extraction.location.evidence, label: "location" });
  if (extraction.peopleCount) spans.push({ quote: extraction.peopleCount.evidence, label: "people" });
  if (extraction.injuries.evidence) spans.push({ quote: extraction.injuries.evidence, label: "injuries" });
  for (const quote of extraction.lifeThreatEvidence) spans.push({ quote, label: "life threat" });
  for (const need of extraction.resourcesNeeded) spans.push({ quote: need.evidence, label: need.type.replace(/_/g, " ") });
  return spans;
}

/** Source text with every AI claim's evidence highlighted - the operator can see exactly what was read. */
export function EvidenceText({ text, extraction }: { text: string; extraction: Extraction }) {
  return (
    <p className="source-text">
      {highlightEvidence(text, evidenceSpans(extraction)).map((segment, index) =>
        segment.label ? (
          <mark key={index} title={segment.label} className={`ev ev-${segment.label.replace(/\s+/g, "-")}`}>
            {segment.text}
          </mark>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </p>
  );
}
