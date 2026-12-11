"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { OutgoingMessage } from "@/lib/client/api";
import { NIGHT_SCRIPT, simulatedClock, type NightEvent } from "@/lib/simulation/nightScript";

export const REPLAY_SPEEDS = [1, 4, 16] as const;
export type ReplaySpeed = (typeof REPLAY_SPEEDS)[number];
/** One simulated minute lasts this long at 1x. */
const MS_PER_SIM_MINUTE = 250;

export interface NightReplay {
  running: boolean;
  done: number;
  total: number;
  clock: string;
  speed: ReplaySpeed;
  setSpeed: (speed: ReplaySpeed) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
}

function toMessage(event: NightEvent): OutgoingMessage {
  const base = new Date();
  base.setHours(20, 0, 0, 0);
  return { text: event.text, receivedAt: new Date(base.getTime() + event.offsetMinutes * 60_000).toISOString() };
}

/** Replays the scripted night through the real API, one event at a time, at a chosen speed. */
export function useNightReplay(send: (messages: OutgoingMessage[]) => Promise<boolean>, script: readonly NightEvent[] = NIGHT_SCRIPT): NightReplay {
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [speed, setSpeed] = useState<ReplaySpeed>(4);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!running) return;
    const event = script[done];
    if (!event) {
      setRunning(false);
      return;
    }
    const previous = done === 0 ? 0 : (script[done - 1]?.offsetMinutes ?? 0);
    const delay = ((event.offsetMinutes - previous) * MS_PER_SIM_MINUTE) / speed;
    timer.current = setTimeout(() => {
      void send([toMessage(event)]).then(() => setDone((count) => count + 1));
    }, delay);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [running, done, speed, script, send]);

  const start = useCallback(() => setRunning(true), []);
  const pause = useCallback(() => setRunning(false), []);
  const reset = useCallback(() => {
    setRunning(false);
    setDone(0);
  }, []);

  const last = script[Math.max(0, done - 1)];
  return {
    running,
    done,
    total: script.length,
    clock: simulatedClock(done === 0 ? 0 : (last?.offsetMinutes ?? 0)),
    speed,
    setSpeed,
    start,
    pause,
    reset,
  };
}
