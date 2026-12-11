"use client";

import { useCallback, useEffect, useState } from "react";
import { readStorage, writeStorage } from "@/lib/client/storage";

export type Theme = "dark" | "light";
const STORAGE_KEY = "crisissense.theme";
const isTheme = (value: unknown): value is Theme => value === "dark" || value === "light";

/**
 * Dark-first (control rooms run dimmed) but respects the OS preference until the operator chooses.
 * The choice is written to <html data-theme>, which the CSS tokens key off. No inline script needed (CSP).
 */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const saved = readStorage(STORAGE_KEY, isTheme);
    const prefersLight = typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: light)").matches;
    setTheme(saved ?? (prefersLight ? "light" : "dark"));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      writeStorage(STORAGE_KEY, next);
      return next;
    });
  }, []);

  return { theme, toggle };
}
