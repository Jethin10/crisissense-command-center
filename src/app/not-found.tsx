import Link from "next/link";

/** Accessible 404 page for unknown routes. */
export default function NotFound() {
  return (
    <main className="status-shell">
      <section className="status-card" aria-labelledby="not-found-title">
        <h1 id="not-found-title">Page not found</h1>
        <p>The requested route does not exist in CrisisSense Command.</p>
        <div className="actions">
          <Link href="/" className="btn btn-primary">
            Return to command center
          </Link>
        </div>
      </section>
    </main>
  );
}
