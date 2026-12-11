"use client";

import type { AuditLogEntry } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";

const TIME = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : TIME.format(date);
}

/** Append-only timeline of every system and operator action. */
export function AuditLogPanel({ log }: { log: readonly AuditLogEntry[] }) {
  const { t } = useLocale();
  if (log.length === 0) return <p className="empty">{t("auditEmpty")}</p>;
  return (
    <div role="log" aria-live="polite" aria-label="Audit log">
      <ol className="timeline">
        {log.map((entry) => (
          <li key={entry.id} className={`timeline-item action-${entry.action}`}>
            <span className="timeline-dot" aria-hidden="true" />
            <div>
              <p className="timeline-head">
                <strong>{entry.action}</strong>
                <span className={`actor actor-${entry.actor}`}>{entry.actor}</span>
                <time className="mono hint" dateTime={entry.at}>
                  {formatTime(entry.at)}
                </time>
              </p>
              <p className="timeline-detail">
                <code>{entry.reportId}</code> {entry.detail}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
