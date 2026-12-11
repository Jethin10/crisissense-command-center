import { MAX_MESSAGE_LENGTH } from "@/lib/domain/schema";

/** C0/C1 control characters except tab and newline. */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
/** Bidirectional overrides and zero-width characters used to hide or reorder text (Trojan Source). */
const INVISIBLE_CHARS = /[​‎‏‪-‮⁦-⁩﻿]/g;
/** Sequences that mimic the delimiters we wrap untrusted text in before it reaches the model. */
const DELIMITER_LOOKALIKES = /<{2,}|>{2,}|<\/?\s*(?:report|system|instruction|citizen_report)[^>]*>/gi;

/**
 * Normalises untrusted citizen text: Unicode NFC, strips control/invisible characters,
 * neutralises delimiter look-alikes, collapses whitespace and bounds length.
 * Zero-width joiners (U+200C/U+200D) are kept because Bengali and Hindi conjuncts need them.
 */
export function sanitizeText(input: string, maxLength: number = MAX_MESSAGE_LENGTH): string {
  return input
    .normalize("NFC")
    .replace(CONTROL_CHARS, " ")
    .replace(INVISIBLE_CHARS, "")
    .replace(DELIMITER_LOOKALIKES, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escapes text for the rare places where an HTML string is unavoidable (e.g. Leaflet tooltips). */
export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char);
}
