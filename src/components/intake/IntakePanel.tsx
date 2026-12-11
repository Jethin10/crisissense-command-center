"use client";

import { FileText, Inbox, Layers, MessageSquareText, Send, Upload } from "lucide-react";
import { useCallback, useId, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { messagesFromCsv, splitBulk } from "@/lib/client/csv";
import { SAMPLE_MESSAGES } from "@/lib/client/samples";
import { MAX_MESSAGE_LENGTH, type Channel } from "@/lib/domain/schema";
import type { OutgoingMessage } from "@/lib/client/api";
import type { RequestStatus } from "@/hooks/useTriageQueue";
import { useLocale } from "../common/LocaleProvider";
import { VoiceButton } from "./VoiceButton";

type Mode = "single" | "bulk" | "csv";

interface IntakePanelProps {
  status: RequestStatus;
  onSubmit: (messages: OutgoingMessage[], channel: Channel) => Promise<boolean>;
}

const MODES = [
  { key: "single", label: "modeSingle", icon: MessageSquareText },
  { key: "bulk", label: "modeBulk", icon: Layers },
  { key: "csv", label: "modeCsv", icon: Upload },
] as const;

/** FileReader-based read (works in every browser, unlike Blob.text in some embedded webviews). */
function readFileText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsText(file);
  });
}

export function IntakePanel({ status, onSubmit }: IntakePanelProps) {
  const { t } = useLocale();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<Mode>("single");
  const [text, setText] = useState("");
  const [csvMessages, setCsvMessages] = useState<string[]>([]);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [voiceUsed, setVoiceUsed] = useState(false);
  const loading = status.state === "loading";
  const limit = mode === "bulk" ? MAX_MESSAGE_LENGTH * 20 : MAX_MESSAGE_LENGTH;

  const appendTranscript = useCallback((transcript: string) => {
    setVoiceUsed(true);
    setText((current) => (current ? `${current} ${transcript}` : transcript));
  }, []);

  const pending = mode === "csv" ? csvMessages : mode === "bulk" ? splitBulk(text) : text.trim() ? [text.trim()] : [];

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (pending.length === 0 || loading) return;
    const channel: Channel = mode === "csv" ? "csv" : mode === "bulk" ? "bulk" : voiceUsed ? "voice" : "text";
    const ok = await onSubmit(
      pending.map((message) => ({ text: message })),
      channel,
    );
    if (ok) {
      setText("");
      setCsvMessages([]);
      setVoiceUsed(false);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      form.current?.requestSubmit();
    }
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    setCsvError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      setCsvMessages([]);
      setCsvError("CSV file exceeds the 200 KB limit.");
      return;
    }
    try {
      const parsed = messagesFromCsv(await readFileText(file));
      setCsvMessages(parsed);
      if (parsed.length === 0) setCsvError("No readable messages found in CSV.");
    } catch {
      setCsvMessages([]);
      setCsvError("Could not read CSV file.");
    }
  };

  return (
    <section className="panel intake" aria-labelledby={`${id}-title`}>
      <div className="panel-head">
        <h2 id={`${id}-title`}>
          <Inbox aria-hidden="true" size={18} /> {t("intakeTitle")}
        </h2>
      </div>
      <form ref={form} onSubmit={submit}>
        <fieldset className="segmented">
          <legend className="visually-hidden">{t("intakeTitle")}</legend>
          {MODES.map(({ key, label, icon: Icon }) => (
            <label key={key} className={mode === key ? "seg seg-active" : "seg"}>
              <input className="visually-hidden" type="radio" name={`${id}-mode`} value={key} checked={mode === key} onChange={() => setMode(key)} />
              <Icon aria-hidden="true" size={15} />
              {t(label)}
            </label>
          ))}
        </fieldset>

        {mode === "csv" ? (
          <div className="field">
            <label htmlFor={`${id}-csv`}>{t("csvLabel")}</label>
            <div className="dropzone">
              <FileText aria-hidden="true" size={22} />
              <input
                id={`${id}-csv`}
                type="file"
                accept=".csv,text/csv"
                aria-invalid={csvError ? true : undefined}
                aria-describedby={csvError ? `${id}-csv-error` : undefined}
                onChange={(event) => void onFile(event)}
              />
            </div>
            {csvError ? (
              <p id={`${id}-csv-error`} role="alert" className="error">
                {csvError}
              </p>
            ) : null}
            {csvMessages.length > 0 ? <p className="hint ok-text">{t("csvLoaded", { count: csvMessages.length })}</p> : null}
          </div>
        ) : (
          <div className="field">
            <label htmlFor={`${id}-text`}>{mode === "bulk" ? t("bulkLabel") : t("messageLabel")}</label>
            <textarea
              id={`${id}-text`}
              value={text}
              rows={mode === "bulk" ? 9 : 5}
              maxLength={limit}
              placeholder={t("messagePlaceholder")}
              aria-describedby={`${id}-meta`}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <div className="textarea-meta" id={`${id}-meta`}>
              <span>{mode === "bulk" && pending.length > 0 ? t("messagesCount", { count: pending.length }) : t("submitHint")}</span>
              <span className="mono">
                {text.length}/{limit}
              </span>
            </div>
            <VoiceButton onTranscript={appendTranscript} />
          </div>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={loading || pending.length === 0} aria-busy={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : <Send aria-hidden="true" size={16} />}
          {loading ? t("analyzing") : t("analyze")}
          {pending.length > 1 ? ` (${pending.length})` : ""}
        </button>
        {status.state === "error" ? (
          <p role="alert" className="error">
            {t("errorRetry", { message: status.message })}
          </p>
        ) : null}
      </form>

      <div className="samples" role="group" aria-labelledby={`${id}-samples`}>
        <p id={`${id}-samples`} className="eyebrow">
          {t("samples")}
        </p>
        <div className="chips">
          {SAMPLE_MESSAGES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              className="chip chip-button"
              aria-label={`${t("samples")}: ${sample.text}`}
              title={sample.text}
              onClick={() => {
                setMode("single");
                setText(sample.text);
              }}
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
