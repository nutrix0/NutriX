import Link from 'next/link';
import type { ReactNode } from 'react';

export interface Crumb {
  href?: string;
  label: string;
}

/** Title block for inner pages: optional breadcrumbs and overline, serif title, brass rule, lead. */
export function PageHead({
  title,
  lead,
  overline,
  crumbs,
  children,
}: {
  title: string;
  lead?: ReactNode;
  overline?: string;
  crumbs?: Crumb[];
  children?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div className="container">
        {crumbs?.length ? (
          <nav aria-label="Breadcrumb" className="breadcrumbs">
            <ol>
              {crumbs.map((c) => (
                <li key={c.label}>
                  {c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        {overline ? <p className="overline">{overline}</p> : null}
        <h1>{title}</h1>
        <hr className="rule" />
        {lead ? <p className="lead">{lead}</p> : null}
        {children}
      </div>
    </div>
  );
}
