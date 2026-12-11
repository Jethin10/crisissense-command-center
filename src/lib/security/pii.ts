export interface MaskResult {
  text: string;
  redactions: number;
}

interface PiiRule {
  label: string;
  pattern: RegExp;
}

/**
 * Order matters: longer, more specific identifiers are masked before phone numbers
 * so that a 12-digit Aadhaar is never half-masked as a phone.
 */
const PII_RULES: PiiRule[] = [
  { label: "EMAIL", pattern: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[A-Za-z]{2,}/gu },
  { label: "AADHAAR", pattern: /(?<![\d০-৯०-९])[2-9২-৯२-९][\d০-৯०-९]{3}[\s-]?[\d০-৯०-९]{4}[\s-]?[\d০-৯०-९]{4}(?![\d০-৯०-९])/gu },
  { label: "PAN", pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  {
    label: "PHONE",
    pattern: /(?<![\d০-৯०-९])(?:(?:\+|00)91[\s-]?|0)?[6-9৬-৯६-९][\d০-৯०-९](?:[\s-]?[\d০-৯०-९]){8}(?![\d০-৯०-९])/gu,
  },
  { label: "LANDLINE", pattern: /(?<!\d)0\d{2,4}[\s-]\d{6,8}(?!\d)/g },
];

/**
 * Masks personal identifiers (email, Aadhaar, PAN, mobile and landline numbers, in Latin,
 * Bengali and Devanagari digits). Runs before text reaches the model, storage or the UI.
 */
export function maskPii(input: string): MaskResult {
  let redactions = 0;
  let text = input;
  for (const rule of PII_RULES) {
    text = text.replace(rule.pattern, () => {
      redactions += 1;
      return `[${rule.label}]`;
    });
  }
  return { text, redactions };
}
