"use client";

import { LOCALES, LOCALE_LABELS, isLocale } from "@/lib/i18n";
import type { HealthState } from "@/hooks/useHealth";
import { useLocale } from "../common/LocaleProvider";

interface AppHeaderProps {
  health: HealthState;
  stats: { total: number; incidents: number; verify: number };
}

export function AppHeader({ health, stats }: AppHeaderProps) {
  const { t, locale, setLocale } = useLocale();
  const engineLabel = health.engine === "gemini" ? t("engineGemini") : health.engine === "rules" ? t("engineRules") : t("engineUnknown");
  return (
    <header className="app-header">
      <div className="brand">
        <h1>{t("appTitle")}</h1>
        <p className="subtitle">{t("appSubtitle")}</p>
      </div>
      <p className="stats" aria-live="polite">
        {t("stats", stats)}
      </p>
      <div className="header-controls">
        <span className={`engine engine-${health.engine}`} role="status">
          <span className="dot" aria-hidden="true" />
          {engineLabel}
        </span>
        <label className="locale-select">
          <span className="visually-hidden">{t("language")}</span>
          <select value={locale} onChange={(event) => isLocale(event.target.value) && setLocale(event.target.value)}>
            {LOCALES.map((code) => (
              <option key={code} value={code} lang={code}>
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}
