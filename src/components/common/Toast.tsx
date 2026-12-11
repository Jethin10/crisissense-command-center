"use client";

import { CheckCircle2 } from "lucide-react";
import { useEffect } from "react";

/** Transient confirmation in a polite live region; disappears after a few seconds. */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(onDone, 4000);
    return () => clearTimeout(id);
  }, [message, onDone]);
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {message ? (
        <div className="toast">
          <CheckCircle2 aria-hidden="true" size={18} />
          {message}
        </div>
      ) : null}
    </div>
  );
}
