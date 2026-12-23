import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="main" id="main">
      <div className="stack" style={{ maxWidth: 560 }}>
        <h1>Not found</h1>
        <p className="muted">That page or record doesn’t exist, or it was removed.</p>
        <div>
          <Link href="/" className="btn">
            Back to the dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
