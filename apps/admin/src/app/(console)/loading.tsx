export default function Loading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <p className="muted">Loading…</p>
    </div>
  );
}
