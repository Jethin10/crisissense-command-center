import { render, type RenderResult } from "@testing-library/react";
import type { ReactElement } from "react";
import { LocaleProvider } from "@/components/common/LocaleProvider";
import type { Locale } from "@/lib/i18n";

export function renderWithLocale(ui: ReactElement, locale: Locale = "en"): RenderResult {
  return render(<LocaleProvider initialLocale={locale}>{ui}</LocaleProvider>);
}
