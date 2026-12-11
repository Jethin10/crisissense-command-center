"use client";

import { useEffect } from "react";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Route-level error boundary: catches unexpected client crashes and lets the operator recover. */
export default function RouteError({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error("CrisisSense route error:", error.digest ?? error.name);
  }, [error]);

  return (
    <main className="status-shell">
      <section className="status-card" role="alert" aria-labelledby="route-error-title">
        <h1 id="route-error-title">Something went wrong</h1>
        <p>The triage console hit an unexpected error. Your saved queue is kept in local storage; try reloading the view.</p>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={reset}>
            Try again
          </button>
        </div>
      </section>
    </main>
  );
}
