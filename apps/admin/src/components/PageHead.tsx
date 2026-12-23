import Link from 'next/link';
import type { ReactNode } from 'react';

export function PageHead({
  title,
  eyebrow,
  lede,
  crumbs,
  actions,
}: {
  title: ReactNode;
  eyebrow?: string;
  lede?: ReactNode;
  crumbs?: { href: string; label: string }[];
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        {crumbs?.length ? (
          <nav className="crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.href}>
                {i > 0 ? ' / ' : ''}
                <Link href={c.href}>{c.label}</Link>
              </span>
            ))}
          </nav>
        ) : null}
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        <div className="rule" />
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}

export function Notice({
  tone = 'info',
  children,
  title,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  children: ReactNode;
  title?: string;
}) {
  return (
    <div className={`notice ${tone === 'info' ? '' : tone}`} role={tone === 'danger' ? 'alert' : undefined}>
      <div>
        {title ? <strong>{title} </strong> : null}
        {children}
      </div>
    </div>
  );
}

const TONES: Record<string, string> = {
  active: 'green',
  published: 'green',
  captured: 'green',
  sent: 'green',
  resolved: 'green',
  premium: 'brass',
  in_review: 'blue',
  scheduled: 'blue',
  sending: 'blue',
  open: 'blue',
  pending_user: 'amber',
  draft: 'amber',
  grace: 'amber',
  pending: 'amber',
  on_hold: 'amber',
  paused: 'amber',
  partially_refunded: 'amber',
  pending_deletion: 'red',
  suspended: 'red',
  rejected: 'red',
  failed: 'red',
  retired: 'red',
  refunded: 'red',
  expired: 'red',
  cancelled: 'red',
};

/** A status badge with a colour by meaning; the text always carries the status too. */
export function Status({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="muted">—</span>;
  return <span className={`pill ${TONES[value] ?? ''}`}>{value.replace(/_/g, ' ')}</span>;
}
