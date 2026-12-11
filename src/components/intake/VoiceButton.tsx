"use client";

import { useState } from "react";
import { SPEECH_LANGUAGES, useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useLocale } from "../common/LocaleProvider";

/** Dictation fills the message box; it never submits on its own. */
export function VoiceButton({ onTranscript }: { onTranscript: (text: string) => void }) {
  const { t } = useLocale();
  const [lang, setLang] = useState<string>(SPEECH_LANGUAGES[0].code);
  const { supported, listening, start, stop } = useSpeechRecognition(onTranscript);

  if (!supported) return <p className="hint">{t("voiceUnsupported")}</p>;
  return (
    <div className="voice">
      <label>
        <span className="visually-hidden">{t("voiceLanguage")}</span>
        <select value={lang} onChange={(event) => setLang(event.target.value)} disabled={listening}>
          {SPEECH_LANGUAGES.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="btn btn-secondary" aria-pressed={listening} onClick={() => (listening ? stop() : start(lang))}>
        <span aria-hidden="true">🎙</span> {listening ? t("voiceStop") : t("voiceStart")}
      </button>
      {listening ? (
        <span role="status" className="hint">
          {t("voiceListening")}
        </span>
      ) : null}
    </div>
  );
}
