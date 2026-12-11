import { bn } from "./bn";
import { en, type Dictionary, type MessageKey } from "./en";
import { hi } from "./hi";

export const LOCALES = ["en", "hi", "bn"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABELS: Readonly<Record<Locale, string>> = { en: "English", hi: "हिन्दी", bn: "বাংলা" };

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = { en, hi, bn };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Looks up a key and fills `{placeholders}`. Falls back to English for any missing key. */
export function translate(locale: Locale, key: MessageKey, params: Record<string, string | number> = {}): string {
  const template = DICTIONARIES[locale][key] || en[key];
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export type { MessageKey };
