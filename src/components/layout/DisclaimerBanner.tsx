"use client";

import { TriangleAlert } from "lucide-react";
import { useLocale } from "../common/LocaleProvider";

/** Always visible: this is a prototype, not an emergency service. */
export function DisclaimerBanner() {
  const { t } = useLocale();
  return (
    <aside className="disclaimer" aria-label="Disclaimer">
      <TriangleAlert aria-hidden="true" size={16} />
      <span>{t("disclaimer")}</span>
    </aside>
  );
}
