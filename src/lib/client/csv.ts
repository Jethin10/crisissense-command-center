import { MAX_BATCH_SIZE } from "@/lib/domain/schema";

/** RFC 4180-style CSV row parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < content.length; i += 1) {
    const char = content[i];
    if (quoted) {
      if (char === '"' && content[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && content[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

const MESSAGE_HEADERS = ["message", "text", "report", "sms", "content", "body"];

/** Extracts message texts from a CSV: uses a message-like header column if present, else the first column. */
export function messagesFromCsv(content: string, limit: number = MAX_BATCH_SIZE): string[] {
  const rows = parseCsv(content.replace(/^﻿/, ""));
  if (rows.length === 0) return [];
  const header = rows[0]?.map((cell) => cell.trim().toLowerCase()) ?? [];
  const column = header.findIndex((cell) => MESSAGE_HEADERS.includes(cell));
  const body = column >= 0 ? rows.slice(1) : rows;
  const index = Math.max(column, 0);
  return body
    .map((row) => row[index]?.trim() ?? "")
    .filter((text) => text.length > 0)
    .slice(0, limit);
}

/** Splits bulk-pasted text into messages: one per non-empty line. */
export function splitBulk(text: string, limit: number = MAX_BATCH_SIZE): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, limit);
}
