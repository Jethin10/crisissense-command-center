import { z } from "zod";

/**
 * Single source of truth for every shape that crosses a trust boundary:
 * LLM output, API requests and API responses are all validated against these schemas.
 */

export const PRIORITIES = ["critical", "high", "medium", "low"] as const;
export const PrioritySchema = z.enum(PRIORITIES);
export type Priority = z.infer<typeof PrioritySchema>;

export const LANGUAGES = ["english", "hindi", "bengali", "code_mixed", "unknown"] as const;
export const LanguageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof LanguageSchema>;

export const HAZARDS = [
  "flood",
  "cyclone",
  "embankment_breach",
  "building_collapse",
  "fire",
  "electrical",
  "medical",
  "landslide",
  "other",
  "unknown",
] as const;
export const HazardSchema = z.enum(HAZARDS);
export type Hazard = z.infer<typeof HazardSchema>;

export const RESOURCE_TYPES = [
  "rescue_boat",
  "search_rescue",
  "ambulance",
  "medical_supplies",
  "food",
  "drinking_water",
  "shelter",
  "evacuation",
  "power_restoration",
  "fire_service",
  "baby_supplies",
] as const;
export const ResourceTypeSchema = z.enum(RESOURCE_TYPES);
export type ResourceType = z.infer<typeof ResourceTypeSchema>;

export const INJURY_STATUSES = ["reported", "none_reported", "unknown"] as const;
export const InjuryStatusSchema = z.enum(INJURY_STATUSES);
export type InjuryStatus = z.infer<typeof InjuryStatusSchema>;

/** Verbatim quote from the source message that justifies an extracted value. */
const EvidenceSchema = z.string().trim().min(1).max(200);

export const GroundedLocationSchema = z.object({ value: z.string().trim().min(2).max(120), evidence: EvidenceSchema });
export const GroundedCountSchema = z.object({ value: z.number().int().min(1).max(100_000), evidence: EvidenceSchema });
export const GroundedResourceSchema = z.object({ type: ResourceTypeSchema, evidence: EvidenceSchema });

export const InjuriesSchema = z.object({
  status: InjuryStatusSchema,
  count: z.number().int().min(1).max(10_000).nullable(),
  evidence: EvidenceSchema.nullable(),
});

/**
 * The extraction contract. Gemini output and the deterministic rule engine both have to satisfy it.
 * Unknown values MUST be null - never guessed.
 */
export const ExtractionSchema = z.object({
  language: LanguageSchema,
  location: GroundedLocationSchema.nullable(),
  peopleCount: GroundedCountSchema.nullable(),
  injuries: InjuriesSchema,
  resourcesNeeded: z.array(GroundedResourceSchema).max(11),
  hazard: HazardSchema,
  urgency: PrioritySchema,
  confidence: z.number().min(0).max(1),
  reason: z.string().trim().min(3).max(400),
  lifeThreatEvidence: z.array(EvidenceSchema).max(6),
  possiblePrank: z.boolean(),
});
export type Extraction = z.infer<typeof ExtractionSchema>;
export type GroundedLocation = z.infer<typeof GroundedLocationSchema>;
export type GroundedCount = z.infer<typeof GroundedCountSchema>;
export type GroundedResource = z.infer<typeof GroundedResourceSchema>;
export type Injuries = z.infer<typeof InjuriesSchema>;

/** One Gemini batch result item: an extraction tagged with the report id it answers. */
export const LlmItemSchema = ExtractionSchema.extend({ id: z.string().min(1).max(40) });
export type LlmItem = z.infer<typeof LlmItemSchema>;

export const CHANNELS = ["text", "bulk", "csv", "voice", "simulation"] as const;
export const ChannelSchema = z.enum(CHANNELS);
export type Channel = z.infer<typeof ChannelSchema>;

export const MAX_MESSAGE_LENGTH = 1500;
export const MAX_BATCH_SIZE = 50;

export const TriageRequestSchema = z.object({
  channel: ChannelSchema.default("text"),
  messages: z
    .array(
      z.object({
        text: z
          .string()
          .min(1)
          .max(MAX_MESSAGE_LENGTH * 2),
        receivedAt: z.iso.datetime().optional(),
      }),
    )
    .min(1)
    .max(MAX_BATCH_SIZE),
});
export type TriageRequest = z.infer<typeof TriageRequestSchema>;

/** Operator edit form - validated before it touches the queue. */
export const OperatorEditSchema = z.object({
  location: z.string().trim().max(120).nullable(),
  peopleCount: z.number().int().min(1).max(100_000).nullable(),
  priority: PrioritySchema,
  note: z.string().trim().max(300),
});
export type OperatorEdit = z.infer<typeof OperatorEditSchema>;
