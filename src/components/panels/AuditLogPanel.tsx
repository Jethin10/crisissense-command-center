"use client";

import type { AuditLogEntry } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";

export function AuditLogPanel({ log }: { log: readonly AuditLogEntry[] }) {
  const { t } = useLocale();
  if (log.length === 0) return <p className="empty">{t("auditEmpty")}</p>;
  return (
    <div role="log" aria-live="polite" aria-label="Audit log">
      <ol className="audit-log">
        {log.map((entry) => (
          <li key={entry.id}>
            <time dateTime={entry.at}>{new Date(entry.at).toLocaleTimeString()}</time> <span className={`actor actor-${entry.actor}`}>{entry.actor}</span>{" "}
            <strong>{entry.action}</strong> <code>{entry.reportId}</code> {entry.detail}
          </li>
        ))}
      </ol>
    </div>
  );
}
