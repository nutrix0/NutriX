import Link from 'next/link';

/**
 * Cursor pagination: "Next" carries the API's cursor in the URL with the current filters; "First page"
 * drops it. (Cursor APIs don't go backwards; the browser's Back button does.)
 */
export function Pager({
  basePath,
  params,
  nextCursor,
  count,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  nextCursor: string | number | null | undefined;
  count: number;
}) {
  const keep = Object.entries(params).filter(([k, v]) => v && k !== 'cursor') as [string, string][];
  const href = (cursor?: string) => {
    const q = new URLSearchParams(keep);
    if (cursor) q.set('cursor', cursor);
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div className="pager">
      <span className="muted">
        {count} shown{params.cursor ? ' (not the first page)' : ''}
      </span>
      <span className="actions">
        {params.cursor ? (
          <Link className="btn-secondary btn-sm" href={href()}>
            First page
          </Link>
        ) : null}
        {nextCursor !== null && nextCursor !== undefined ? (
          <Link className="btn-secondary btn-sm" href={href(String(nextCursor))}>
            Next page →
          </Link>
        ) : null}
      </span>
    </div>
  );
}

/** Page-number pagination (the CMS lists use page/limit with a total). */
export function PagePager({
  basePath,
  params,
  page,
  limit,
  total,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  limit: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const keep = Object.entries(params).filter(([k, v]) => v && k !== 'page') as [string, string][];
  const href = (p: number) => {
    const q = new URLSearchParams(keep);
    if (p > 1) q.set('page', String(p));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div className="pager">
      <span className="muted">
        {total} item{total === 1 ? '' : 's'} · page {page} of {pages}
      </span>
      <span className="actions">
        {page > 1 ? (
          <Link className="btn-secondary btn-sm" href={href(page - 1)}>
            ← Previous
          </Link>
        ) : null}
        {page < pages ? (
          <Link className="btn-secondary btn-sm" href={href(page + 1)}>
            Next →
          </Link>
        ) : null}
      </span>
    </div>
  );
}
