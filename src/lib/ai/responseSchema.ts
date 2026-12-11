import { HAZARDS, INJURY_STATUSES, LANGUAGES, PRIORITIES, RESOURCE_TYPES } from "@/lib/domain/schema";

const evidence = { type: "STRING", description: "Verbatim quote from the report" } as const;

/** Gemini structured-output schema (OpenAPI subset). Mirrors `LlmItemSchema`; results are normalised then Zod-validated item by item. */
export const GEMINI_BATCH_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          language: { type: "STRING", enum: [...LANGUAGES] },
          location: {
            type: "OBJECT",
            nullable: true,
            properties: { value: { type: "STRING" }, evidence },
            required: ["value", "evidence"],
          },
          peopleCount: {
            type: "OBJECT",
            nullable: true,
            properties: { value: { type: "INTEGER" }, evidence },
            required: ["value", "evidence"],
          },
          injuries: {
            type: "OBJECT",
            properties: {
              status: { type: "STRING", enum: [...INJURY_STATUSES] },
              count: { type: "INTEGER", nullable: true },
              evidence: { type: "STRING", nullable: true },
            },
            required: ["status", "count", "evidence"],
          },
          resourcesNeeded: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { type: { type: "STRING", enum: [...RESOURCE_TYPES] }, evidence },
              required: ["type", "evidence"],
            },
          },
          hazard: { type: "STRING", enum: [...HAZARDS] },
          urgency: { type: "STRING", enum: [...PRIORITIES] },
          confidence: { type: "NUMBER" },
          reason: { type: "STRING" },
          lifeThreatEvidence: { type: "ARRAY", items: { type: "STRING" } },
          possiblePrank: { type: "BOOLEAN" },
        },
        required: [
          "id",
          "language",
          "location",
          "peopleCount",
          "injuries",
          "resourcesNeeded",
          "hazard",
          "urgency",
          "confidence",
          "reason",
          "lifeThreatEvidence",
          "possiblePrank",
        ],
      },
    },
  },
  required: ["results"],
} as const;
