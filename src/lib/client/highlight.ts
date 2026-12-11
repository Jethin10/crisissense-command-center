export interface Segment {
  text: string;
  /** Field label when this segment is evidence for an extracted value. */
  label: string | null;
}

export interface EvidenceSpan {
  quote: string;
  label: string;
}

const COMBINING_MARK = /\p{M}/u;

/**
 * Never end a highlight in the middle of a grapheme cluster: Bengali/Devanagari vowel signs and
 * viramas following the quote stay with it, otherwise they render as orphaned dotted circles.
 */
function extendOverMarks(text: string, end: number): number {
  let cursor = end;
  while (cursor < text.length && COMBINING_MARK.test(text[cursor] ?? "")) cursor += 1;
  return cursor;
}

/**
 * Splits text into plain and highlighted segments for every evidence quote found (case-insensitive).
 * Overlaps keep the earliest/longest span. Output is rendered as React text, never as HTML.
 */
export function highlightEvidence(text: string, spans: readonly EvidenceSpan[]): Segment[] {
  const lower = text.toLowerCase();
  const ranges: Array<{ start: number; end: number; label: string }> = [];
  for (const span of spans) {
    const quote = span.quote.trim().toLowerCase();
    if (!quote) continue;
    const start = lower.indexOf(quote);
    if (start >= 0) ranges.push({ start, end: extendOverMarks(text, start + quote.length), label: span.label });
  }
  ranges.sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: Segment[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start < cursor) continue;
    if (range.start > cursor) segments.push({ text: text.slice(cursor, range.start), label: null });
    segments.push({ text: text.slice(range.start, range.end), label: range.label });
    cursor = range.end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), label: null });
  return segments;
}
