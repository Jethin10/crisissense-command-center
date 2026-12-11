"use client";

import { Moon, Pause, Play, RotateCcw } from "lucide-react";
import { useId } from "react";
import { REPLAY_SPEEDS, type NightReplay, type ReplaySpeed } from "@/hooks/useNightReplay";
import { useLocale } from "../common/LocaleProvider";

function isReplaySpeed(value: number): value is ReplaySpeed {
  return REPLAY_SPEEDS.some((speed) => speed === value);
}

export function NightReplayPanel({ replay }: { replay: NightReplay }) {
  const { t } = useLocale();
  const id = useId();
  const finished = replay.done >= replay.total;
  const percent = Math.round((replay.done / Math.max(replay.total, 1)) * 100);
  return (
    <section className="panel night" aria-labelledby={`${id}-title`}>
      <div className="panel-head">
        <h2 id={`${id}-title`}>
          <Moon aria-hidden="true" size={18} /> {t("nightTitle")}
        </h2>
        {replay.running ? <span className="live-tag">LIVE</span> : null}
      </div>
      <p className="hint">{t("nightDescription")}</p>

      <div className="night-clock" aria-hidden="true">
        <span className="eyebrow">{t("simulatedTime")}</span>
        <span className="night-time mono">{replay.clock}</span>
      </div>
      <div className="meter" aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </div>
      <progress className="visually-hidden" max={replay.total} value={replay.done} aria-labelledby={`${id}-progress`} />
      <p id={`${id}-progress`} className="hint" aria-live="polite">
        {t("nightProgress", { done: replay.done, total: replay.total, time: replay.clock })}
      </p>

      <div className="actions">
        {replay.running ? (
          <button type="button" className="btn btn-secondary" onClick={replay.pause}>
            <Pause aria-hidden="true" size={16} />
            {t("nightPause")}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={replay.start} disabled={finished}>
            <Play aria-hidden="true" size={16} />
            {replay.done === 0 ? t("nightStart") : t("nightResume")}
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={replay.reset} disabled={replay.done === 0}>
          <RotateCcw aria-hidden="true" size={15} />
          {t("nightReset")}
        </button>
        <label className="select-compact inline-field">
          {t("nightSpeed")}
          <select
            value={replay.speed}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (isReplaySpeed(next)) replay.setSpeed(next);
            }}
          >
            {REPLAY_SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
