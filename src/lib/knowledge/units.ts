import type { ResourceType } from "@/lib/domain/schema";

export interface ResponseUnit {
  id: string;
  label: string;
  provides: readonly ResourceType[];
  /** How many of this unit the demo control room has available tonight. */
  available: number;
  /** Rough people-capacity per unit, used to size suggestions. */
  capacity: number;
}

/** Demo inventory for a Purba Medinipur cyclone night. Illustrative only - not real deployment data. */
export const RESPONSE_UNITS: readonly ResponseUnit[] = [
  { id: "ndrf-boat", label: "NDRF flood rescue boat team", provides: ["rescue_boat", "search_rescue"], available: 6, capacity: 8 },
  { id: "sdrf-sar", label: "SDRF search & rescue squad", provides: ["search_rescue", "evacuation"], available: 5, capacity: 15 },
  { id: "als-108", label: "108 ALS ambulance", provides: ["ambulance"], available: 8, capacity: 2 },
  { id: "medical-team", label: "Block medical team (BMOH)", provides: ["medical_supplies"], available: 4, capacity: 40 },
  { id: "relief-food", label: "BDO dry-ration relief van", provides: ["food", "baby_supplies"], available: 6, capacity: 100 },
  { id: "phed-water", label: "PHED drinking-water tanker", provides: ["drinking_water"], available: 4, capacity: 200 },
  { id: "civil-defence", label: "Civil Defence evacuation team", provides: ["evacuation", "shelter"], available: 6, capacity: 25 },
  { id: "shelter-kit", label: "Tarpaulin & shelter kit lot", provides: ["shelter"], available: 10, capacity: 10 },
  { id: "wbsedcl-crew", label: "WBSEDCL power emergency crew", provides: ["power_restoration"], available: 3, capacity: 1000 },
  { id: "fire-tender", label: "WB Fire & Emergency tender", provides: ["fire_service"], available: 3, capacity: 50 },
];

/** Preference order when several units can satisfy a need (life-saving tiers first). */
export const RESOURCE_TIER: Readonly<Record<ResourceType, number>> = {
  rescue_boat: 1,
  search_rescue: 1,
  ambulance: 1,
  fire_service: 1,
  evacuation: 2,
  medical_supplies: 2,
  power_restoration: 2,
  drinking_water: 3,
  baby_supplies: 3,
  food: 3,
  shelter: 3,
};
