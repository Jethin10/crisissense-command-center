"use client";

import { HeartPulse, MapPin, MapPinOff, Users } from "lucide-react";
import type { Extraction } from "@/lib/domain/schema";
import { useLocale } from "../common/LocaleProvider";
import { humanize, RESOURCE_ICON } from "../common/icons";

const MAX_NEEDS = 4;

/** The four facts an operator scans first, each hover-linked to the quote it came from. */
export function FactChips({ extraction, locationOverride }: { extraction: Extraction; locationOverride?: string | null }) {
  const { t } = useLocale();
  const location = locationOverride ?? extraction.location?.value ?? null;
  const needs = extraction.resourcesNeeded;
  return (
    <ul className="facts" aria-label={t("aiExtraction")}>
      {location ? (
        <li className="chip" title={extraction.location?.evidence}>
          <MapPin aria-hidden="true" size={14} />
          {location}
        </li>
      ) : (
        <li className="chip chip-warn">
          <MapPinOff aria-hidden="true" size={14} />
          {t("location")}: {t("unknown")}
        </li>
      )}
      {extraction.peopleCount ? (
        <li className="chip" title={extraction.peopleCount.evidence}>
          <Users aria-hidden="true" size={14} />
          {extraction.peopleCount.value} {t("people").toLowerCase()}
        </li>
      ) : null}
      {extraction.injuries.status !== "unknown" ? (
        <li className={extraction.injuries.status === "reported" ? "chip chip-danger" : "chip"} title={extraction.injuries.evidence ?? undefined}>
          <HeartPulse aria-hidden="true" size={14} />
          {extraction.injuries.status === "reported" ? `${extraction.injuries.count ?? ""} ${t("injured")}`.trim() : t("noInjuries")}
        </li>
      ) : null}
      {needs.slice(0, MAX_NEEDS).map((need) => {
        const Icon = RESOURCE_ICON[need.type];
        return (
          <li key={need.type} className="chip chip-need" title={need.evidence}>
            <Icon aria-hidden="true" size={14} />
            {humanize(need.type)}
          </li>
        );
      })}
      {needs.length > MAX_NEEDS ? <li className="chip">+{needs.length - MAX_NEEDS}</li> : null}
    </ul>
  );
}
