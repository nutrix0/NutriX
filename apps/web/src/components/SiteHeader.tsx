import Link from 'next/link';
import { getDict } from '@/i18n';
import { localePath, type Locale } from '@/lib/locale';
import { LangSwitch } from './LangSwitch';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import styles from './chrome.module.css';

export function SiteHeader({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const p = (path: string) => localePath(locale, path);
  const links = [
    { href: p('/features'), label: d.nav.features },
    { href: p('/exercises'), label: d.nav.exercises },
    { href: p('/foods'), label: d.nav.foods },
    { href: p('/pricing'), label: d.nav.pricing },
    { href: p('/blog'), label: d.nav.blog },
  ];
  const themeLabels = {
    theme: d.common.theme,
    system: d.common.themeSystem,
    light: d.common.themeLight,
    dark: d.common.themeDark,
  };
  return (
    <header className={styles.header}>
      <div className={`container ${styles.headerInner}`}>
        <Logo href={p('/')} />
        <nav aria-label={d.nav.primary} className={styles.nav}>
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.actions}>
          <LangSwitch locale={locale} label={d.common.language} />
          <ThemeToggle labels={themeLabels} />
          <Link href={p('/login')} className={`${styles.signIn} ${styles.desktopOnly}`}>
            {d.common.signIn}
          </Link>
          <Link href={p('/register')} className={`btn btn-primary btn-sm ${styles.desktopOnly}`}>
            {d.common.createAccount}
          </Link>
          <details className={styles.menu}>
            <summary className={styles.iconButton} aria-label={d.common.menu}>
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </summary>
            <div className={styles.menuPanel}>
              <ul>
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
                <li>
                  <Link href={p('/login')}>{d.common.signIn}</Link>
                </li>
              </ul>
              <Link href={p('/register')} className="btn btn-primary">
                {d.common.createAccount}
              </Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
