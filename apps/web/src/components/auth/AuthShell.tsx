import type { ReactNode } from 'react';
import { getDict } from '@/i18n';
import type { Locale } from '@/lib/locale';
import styles from './auth.module.css';

/** Two-panel layout for sign-in pages: an editorial panel and the form card. */
export function AuthShell({
  locale,
  title,
  lead,
  children,
  footer,
}: {
  locale: Locale;
  title: string;
  lead: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const d = getDict(locale);
  return (
    <div className={styles.wrap}>
      <div className="container">
        <div className={styles.grid}>
          <div className={styles.panel} aria-hidden="true">
            <p className={styles.overline}>{d.home.overline}</p>
            <p className={styles.quote}>{d.footer.tagline}</p>
            <ul>
              {d.home.features.slice(0, 3).map((f) => (
                <li key={f.title}>{f.title}</li>
              ))}
            </ul>
          </div>
          <div className={styles.card}>
            <h1>{title}</h1>
            <hr className="rule" />
            <p className="muted">{lead}</p>
            {children}
            {footer ? <div className={styles.footer}>{footer}</div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
