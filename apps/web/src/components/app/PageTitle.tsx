import type { ReactNode } from 'react';
import styles from './app.module.css';

export function PageTitle({
  title,
  lead,
  overline,
  actions,
}: {
  title: string;
  lead?: ReactNode;
  overline?: string;
  actions?: ReactNode;
}) {
  return (
    <header className={styles.pageTitle}>
      <div className={styles.titleRow}>
        <div>
          {overline ? <p className="overline">{overline}</p> : null}
          <h1>{title}</h1>
        </div>
        {actions}
      </div>
      <hr className="rule" />
      {lead ? <p>{lead}</p> : null}
    </header>
  );
}
