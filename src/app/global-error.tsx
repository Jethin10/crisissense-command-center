"use client";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** Root error boundary fallback if the root layout itself fails to render. */
export default function GlobalError({ reset }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body>
        <main className="status-shell">
          <section className="status-card" role="alert" aria-labelledby="global-error-title">
            <h1 id="global-error-title">CrisisSense Command unavailable</h1>
            <p>An unexpected error interrupted the console. This is a decision-support prototype; in a real emergency, call 112.</p>
            <div className="actions">
              <button type="button" className="btn btn-primary" onClick={reset}>
                Reload console
              </button>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
