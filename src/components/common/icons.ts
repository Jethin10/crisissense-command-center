import {
  Ambulance,
  Baby,
  Building2,
  CircleHelp,
  CloudLightning,
  Construction,
  FireExtinguisher,
  Flame,
  GlassWater,
  HeartPulse,
  LifeBuoy,
  Mountain,
  Pill,
  PlugZap,
  Route,
  Sailboat,
  Tent,
  Utensils,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { Hazard, ResourceType } from "@/lib/domain/schema";

export const HAZARD_ICON: Readonly<Record<Hazard, LucideIcon>> = {
  flood: Waves,
  cyclone: Wind,
  embankment_breach: Construction,
  building_collapse: Building2,
  fire: Flame,
  electrical: Zap,
  medical: HeartPulse,
  landslide: Mountain,
  other: CloudLightning,
  unknown: CircleHelp,
};

export const RESOURCE_ICON: Readonly<Record<ResourceType, LucideIcon>> = {
  rescue_boat: Sailboat,
  search_rescue: LifeBuoy,
  ambulance: Ambulance,
  medical_supplies: Pill,
  food: Utensils,
  drinking_water: GlassWater,
  shelter: Tent,
  evacuation: Route,
  power_restoration: PlugZap,
  fire_service: FireExtinguisher,
  baby_supplies: Baby,
};

/** "rescue_boat" -> "rescue boat" */
export const humanize = (value: string): string => value.replace(/_/g, " ");
