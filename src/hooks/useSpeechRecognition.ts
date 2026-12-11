"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Minimal typing for the (prefixed) Web Speech API, which TypeScript's DOM lib does not ship. */
interface SpeechResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const SPEECH_LANGUAGES = [
  { code: "hi-IN", label: "हिन्दी" },
  { code: "bn-IN", label: "বাংলা" },
  { code: "en-IN", label: "English (India)" },
] as const;

/**
 * Browser-native dictation. Audio never leaves the browser's speech service through our app;
 * the transcript only fills the textarea and is never auto-submitted.
 */
export function useSpeechRecognition(onTranscript: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => setSupported(getRecognitionCtor() !== null), []);
  useEffect(() => () => recognition.current?.stop(), []);

  const start = useCallback(
    (lang: string) => {
      const Ctor = getRecognitionCtor();
      if (!Ctor) return;
      const instance = new Ctor();
      instance.lang = lang;
      instance.interimResults = false;
      instance.continuous = false;
      instance.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (transcript) onTranscript(transcript);
      };
      instance.onend = () => setListening(false);
      instance.onerror = () => setListening(false);
      recognition.current = instance;
      setListening(true);
      instance.start();
    },
    [onTranscript],
  );

  const stop = useCallback(() => {
    recognition.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, start, stop };
}
