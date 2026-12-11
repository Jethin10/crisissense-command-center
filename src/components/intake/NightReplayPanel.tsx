"use client";

import { useId } from "react";
import { REPLAY_SPEEDS, type NightReplay, type ReplaySpeed } from "@/hooks/useNightReplay";
import { useLocale } from "../common/LocaleProvider";

export function NightReplayPanel({ replay }: { replay: NightReplay }) {
  const { t } = useLocale();
  const id = useId();
  const finished = replay.done >= replay.total;
  return (
    <section className="panel night" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{t("nightTitle")}</h2>
      <p className="hint">{t("nightDescription")}</p>
      <div className="actions">
        {replay.running ? (
          <button type="button" className="btn btn-secondary" onClick={replay.pause}>
            {t("nightPause")}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={replay.start} disabled={finished}>
            {replay.done === 0 ? t("nightStart") : t("nightResume")}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={replay.reset} disabled={replay.done === 0}>
          {t("nightReset")}
        </button>
        <label className="inline-field">
          {t("nightSpeed")}
          <select value={replay.speed} onChange={(event) => replay.setSpeed(Number(event.target.value) as ReplaySpeed)}>
            {REPLAY_SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
      </div>
      <progress max={replay.total} value={replay.done} aria-labelledby={`${id}-progress`} />
      <p id={`${id}-progress`} className="hint" aria-live="polite">
        {t("nightProgress", { done: replay.done, total: replay.total, time: replay.clock })}
      </p>
    </section>
  );
}
