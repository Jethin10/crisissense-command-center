"use client";

import { Moon, Radio, Sparkles } from "lucide-react";
import { useLocale } from "../common/LocaleProvider";

interface EmptyQueueProps {
  onLoadSamples?: () => void;
  onSimulate?: () => void;
}

/** First-run state: one click to a populated, realistic queue. */
export function EmptyQueue({ onLoadSamples, onSimulate }: EmptyQueueProps) {
  const { t } = useLocale();
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Radio size={28} />
      </span>
      <h3>{t("emptyTitle")}</h3>
      <p className="empty">{t("queueEmpty")}</p>
      {onLoadSamples || onSimulate ? (
        <div className="actions actions-center">
          {onLoadSamples ? (
            <button type="button" className="btn btn-primary" onClick={onLoadSamples}>
              <Sparkles aria-hidden="true" size={16} />
              {t("loadSamples")}
            </button>
          ) : null}
          {onSimulate ? (
            <button type="button" className="btn btn-secondary" onClick={onSimulate}>
              <Moon aria-hidden="true" size={16} />
              {t("nightTitle")}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
