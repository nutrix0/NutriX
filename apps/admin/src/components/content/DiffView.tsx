import { humanize } from '@/lib/format';

export interface Change {
  path: string;
  op: 'added' | 'removed' | 'changed';
  from?: unknown;
  to?: unknown;
}

/** Compact text for a JSON value in a diff cell. */
export function show(v: unknown): string {
  if (v === undefined) return '';
  if (v === null) return 'null';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const s = JSON.stringify(v);
  return s.length > 400 ? `${s.slice(0, 400)}…` : s;
}

/** Field-by-field changes between two revisions (from the server's diff). */
export function DiffView({ changes, fromLabel, toLabel }: { changes: Change[]; fromLabel: string; toLabel: string }) {
  if (!changes.length)
    return (
      <p className="empty">
        No differences between {fromLabel} and {toLabel}.
      </p>
    );
  return (
    <div className="table-wrap">
      <table className="data">
        <caption className="sr-only">
          Changes from {fromLabel} to {toLabel}
        </caption>
        <thead>
          <tr>
            <th>Field</th>
            <th>Change</th>
            <th>{fromLabel}</th>
            <th>{toLabel}</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((c) => (
            <tr key={`${c.path}-${c.op}`}>
              <td className="mono small">{c.path}</td>
              <td>
                <span className={`pill ${c.op === 'added' ? 'green' : c.op === 'removed' ? 'red' : 'amber'}`}>
                  {humanize(c.op)}
                </span>
              </td>
              <td>
                {c.op === 'added' ? <span className="muted">—</span> : <span className="diff-del">{show(c.from)}</span>}
              </td>
              <td>
                {c.op === 'removed' ? <span className="muted">—</span> : <span className="diff-add">{show(c.to)}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
