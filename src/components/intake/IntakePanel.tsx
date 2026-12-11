"use client";

import { useCallback, useId, useState, type ChangeEvent, type FormEvent } from "react";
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

const MODES: ReadonlyArray<{ key: Mode; label: "modeSingle" | "modeBulk" | "modeCsv" }> = [
  { key: "single", label: "modeSingle" },
  { key: "bulk", label: "modeBulk" },
  { key: "csv", label: "modeCsv" },
];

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
  const [mode, setMode] = useState<Mode>("single");
  const [text, setText] = useState("");
  const [csvMessages, setCsvMessages] = useState<string[]>([]);
  const [voiceUsed, setVoiceUsed] = useState(false);
  const loading = status.state === "loading";

  const appendTranscript = useCallback((transcript: string) => {
    setVoiceUsed(true);
    setText((current) => (current ? `${current} ${transcript}` : transcript));
  }, []);

  const pending = mode === "csv" ? csvMessages : mode === "bulk" ? splitBulk(text) : text.trim() ? [text.trim()] : [];

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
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

  const onFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file || file.size > 200_000) return;
    setCsvMessages(messagesFromCsv(await readFileText(file)));
  };

  return (
    <section className="panel intake" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{t("intakeTitle")}</h2>
      <form onSubmit={submit}>
        <fieldset className="segmented">
          <legend className="visually-hidden">{t("intakeTitle")}</legend>
          {MODES.map((item) => (
            <label key={item.key} className={mode === item.key ? "seg seg-active" : "seg"}>
              <input type="radio" name={`${id}-mode`} value={item.key} checked={mode === item.key} onChange={() => setMode(item.key)} />
              {t(item.label)}
            </label>
          ))}
        </fieldset>

        {mode === "csv" ? (
          <div className="field">
            <label htmlFor={`${id}-csv`}>{t("csvLabel")}</label>
            <input id={`${id}-csv`} type="file" accept=".csv,text/csv" onChange={(event) => void onFile(event)} />
            {csvMessages.length > 0 ? <p className="hint">{t("csvLoaded", { count: csvMessages.length })}</p> : null}
          </div>
        ) : (
          <div className="field">
            <label htmlFor={`${id}-text`}>{mode === "bulk" ? t("bulkLabel") : t("messageLabel")}</label>
            <textarea
              id={`${id}-text`}
              value={text}
              rows={mode === "bulk" ? 8 : 4}
              maxLength={mode === "bulk" ? MAX_MESSAGE_LENGTH * 20 : MAX_MESSAGE_LENGTH}
              placeholder={t("messagePlaceholder")}
              onChange={(event) => setText(event.target.value)}
            />
            <VoiceButton onTranscript={appendTranscript} />
          </div>
        )}

        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={loading || pending.length === 0} aria-busy={loading}>
            {loading ? t("analyzing") : t("analyze")}
            {pending.length > 1 ? ` (${pending.length})` : ""}
          </button>
        </div>
        {status.state === "error" ? (
          <p role="alert" className="error">
            {t("errorRetry", { message: status.message })}
          </p>
        ) : null}
      </form>

      <details className="samples">
        <summary>{t("samples")}</summary>
        <ul>
          {SAMPLE_MESSAGES.map((sample) => (
            <li key={sample}>
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setMode("single");
                  setText(sample);
                }}
              >
                {sample}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
