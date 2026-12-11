"use client";

import type { Priority } from "@/lib/domain/schema";
import { useLocale } from "./LocaleProvider";

const ICON: Readonly<Record<Priority, string>> = { critical: "▲▲", high: "▲", medium: "■", low: "▽" };

/** Priority is conveyed by text and shape, never by colour alone. */
export function PriorityBadge({ level, score }: { level: Priority; score?: number }) {
  const { t } = useLocale();
  return (
    <span className={`badge badge-${level}`}>
      <span aria-hidden="true" className="badge-shape">
        {ICON[level]}
      </span>
      {t(level)}
      {score !== undefined ? <span className="badge-score mono"> {score}</span> : null}
    </span>
  );
}
