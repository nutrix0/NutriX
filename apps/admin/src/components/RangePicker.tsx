import Link from 'next/link';

export const RANGES = [7, 30, 90, 365] as const;
export const parseRange = (v: string | undefined, fallback = 30) => {
  const n = Number(v);
  return (RANGES as readonly number[]).includes(n) ? n : fallback;
};

/** Last 7 / 30 / 90 / 365 days, as links so the choice is in the URL. */
export function RangePicker({ basePath, current }: { basePath: string; current: number }) {
  return (
    <nav className="tabs" aria-label="Date range" style={{ marginBottom: 0, borderBottom: 0 }}>
      {RANGES.map((r) => (
        <Link key={r} href={`${basePath}?range=${r}`} aria-current={r === current ? 'page' : undefined}>
          {r === 365 ? '1 year' : `${r} days`}
        </Link>
      ))}
    </nav>
  );
}
