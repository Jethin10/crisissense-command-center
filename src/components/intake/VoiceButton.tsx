"use client";

import { Mic, Square } from "lucide-react";
import { useState } from "react";
import { SPEECH_LANGUAGES, useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useLocale } from "../common/LocaleProvider";

/** Dictation fills the message box; it never submits on its own. */
export function VoiceButton({ onTranscript }: { onTranscript: (text: string) => void }) {
  const { t } = useLocale();
  const [lang, setLang] = useState<string>(SPEECH_LANGUAGES[0].code);
  const { supported, listening, start, stop } = useSpeechRecognition(onTranscript);

  if (!supported) return <p className="hint voice-hint">{t("voiceUnsupported")}</p>;
  return (
    <div className="voice">
      <label className="select-compact">
        <span className="visually-hidden">{t("voiceLanguage")}</span>
        <select value={lang} onChange={(event) => setLang(event.target.value)} disabled={listening}>
          {SPEECH_LANGUAGES.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={`btn btn-secondary btn-small${listening ? " is-recording" : ""}`}
        aria-pressed={listening}
        onClick={() => (listening ? stop() : start(lang))}
      >
        {listening ? <Square aria-hidden="true" size={14} /> : <Mic aria-hidden="true" size={15} />}
        {listening ? t("voiceStop") : t("voiceStart")}
      </button>
      {listening ? (
        <span role="status" className="hint recording-dot">
          {t("voiceListening")}
        </span>
      ) : null}
    </div>
  );
}
