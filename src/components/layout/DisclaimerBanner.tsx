"use client";

import { useLocale } from "../common/LocaleProvider";

/** Always visible: this is a prototype, not an emergency service. */
export function DisclaimerBanner() {
  const { t } = useLocale();
  return (
    <aside className="disclaimer" aria-label="Disclaimer">
      <strong aria-hidden="true">⚠</strong> {t("disclaimer")}
    </aside>
  );
}
