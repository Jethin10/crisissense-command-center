"use client";

import { Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocale } from "../common/LocaleProvider";

const FORMAT = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

/** Control-room clock in IST. Rendered after mount only, so server and client HTML always match. */
export function LiveClock() {
  const { t } = useLocale();
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = (): void => setNow(FORMAT.format(new Date()));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="clock" title={t("localTime")}>
      <Clock aria-hidden="true" size={15} />
      <time className="mono">{now ?? "--:--"}</time>
      <span className="clock-zone">IST</span>
    </span>
  );
}
