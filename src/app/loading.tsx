/** Streaming loading fallback while the command center shell initialises. */
export default function Loading() {
  return (
    <main className="status-shell">
      <section className="status-card" role="status" aria-live="polite" aria-busy="true">
        <h1>Loading CrisisSense Command</h1>
        <p>Initialising triage console…</p>
      </section>
    </main>
  );
}
