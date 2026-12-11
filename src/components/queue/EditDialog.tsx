"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { OperatorEditSchema, PRIORITIES, type OperatorEdit, type Priority } from "@/lib/domain/schema";
import type { TriagedReport } from "@/lib/domain/types";
import { useLocale } from "../common/LocaleProvider";

interface EditDialogProps {
  report: TriagedReport;
  initial: OperatorEdit | null;
  onSave: (edit: OperatorEdit) => void;
  onClose: () => void;
}

const FOCUSABLE = 'input, select, textarea, button, [href], [tabindex]:not([tabindex="-1"])';

function isPriority(value: string): value is Priority {
  return PRIORITIES.some((level) => level === value);
}

/** Modal edit form: focus trapped, Escape closes, values validated with Zod before saving. */
export function EditDialog({ report, initial, onSave, onClose }: EditDialogProps) {
  const { t } = useLocale();
  const id = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [location, setLocation] = useState(initial?.location ?? report.extraction.location?.value ?? "");
  const [people, setPeople] = useState(String(initial?.peopleCount ?? report.extraction.peopleCount?.value ?? ""));
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? report.priority.level);
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      previous?.focus();
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !dialog.current) return;
    const nodes = Array.from(dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const parsed = OperatorEditSchema.safeParse({
      location: location.trim() || null,
      peopleCount: people.trim() ? Number(people) : null,
      priority,
      note,
    });
    if (!parsed.success) {
      setError(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "));
      return;
    }
    onSave(parsed.data);
  };

  return (
    <div className="modal-backdrop" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={error ? `${id}-error` : undefined}
        className="modal"
        onKeyDown={onKeyDown}
      >
        <h2 id={`${id}-title`}>{t("editTitle")}</h2>
        <p className="source-text">{report.maskedText}</p>
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor={`${id}-loc`}>{t("location")}</label>
            <input id={`${id}-loc`} value={location} maxLength={120} onChange={(event) => setLocation(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor={`${id}-people`}>{t("people")}</label>
            <input
              id={`${id}-people`}
              inputMode="numeric"
              value={people}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(event) => setPeople(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-priority`}>{t("priority")}</label>
            <select id={`${id}-priority`} value={priority} onChange={(event) => isPriority(event.target.value) && setPriority(event.target.value)}>
              {PRIORITIES.map((level) => (
                <option key={level} value={level}>
                  {t(level)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${id}-note`}>{t("editNote")}</label>
            <textarea id={`${id}-note`} rows={2} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
          {error ? (
            <p id={`${id}-error`} role="alert" className="error">
              {error}
            </p>
          ) : null}
          <div className="actions">
            <button type="submit" className="btn btn-primary">
              {t("save")}
            </button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {t("cancel")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
