"use client";

import { Languages, Moon, Sun } from "lucide-react";
import { LOCALES, LOCALE_LABELS, isLocale } from "@/lib/i18n";
import type { HealthState } from "@/hooks/useHealth";
import type { Theme } from "@/hooks/useTheme";
import { useLocale } from "../common/LocaleProvider";
import { LiveClock } from "./LiveClock";

interface AppHeaderProps {
  health: HealthState;
  theme: Theme;
  onToggleTheme: () => void;
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--critical)" />
      <path d="M5 17h5l3-7 5 13 3-6h6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AppHeader({ health, theme, onToggleTheme }: AppHeaderProps) {
  const { t, locale, setLocale } = useLocale();
  const engineLabel = health.engine === "gemini" ? t("engineGemini") : health.engine === "rules" ? t("engineRules") : t("engineUnknown");
  return (
    <header className="app-header">
      <div className="brand">
        <BrandMark />
        <div>
          <h1>{t("appTitle")}</h1>
          <p className="subtitle">{t("appSubtitle")}</p>
        </div>
      </div>
      <div className="header-controls">
        <LiveClock />
        <span className={`engine engine-${health.engine}`} role="status">
          <span className="pulse" aria-hidden="true" />
          {engineLabel}
        </span>
        <button
          type="button"
          className="icon-button"
          onClick={onToggleTheme}
          aria-pressed={theme === "dark"}
          aria-label={theme === "dark" ? t("themeLight") : t("themeDark")}
          title={theme === "dark" ? t("themeLight") : t("themeDark")}
        >
          {theme === "dark" ? <Sun aria-hidden="true" size={18} /> : <Moon aria-hidden="true" size={18} />}
        </button>
        <label className="locale-select">
          <Languages aria-hidden="true" size={16} />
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
