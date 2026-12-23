import Link from 'next/link';
import { fmt, getDict } from '@/i18n';
import { localePath, type Locale } from '@/lib/locale';
import { Logo } from './Logo';
import styles from './chrome.module.css';

export function SiteFooter({ locale }: { locale: Locale }) {
  const d = getDict(locale);
  const p = (path: string) => localePath(locale, path);
  const year = new Date().getFullYear();
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.footerGrid}>
          <div>
            <Logo href={p('/')} />
            <p className={styles.footerTagline}>{d.footer.tagline}</p>
            <p className={styles.footerSmall}>{d.common.adultsOnly}</p>
          </div>
          <nav aria-label={d.nav.footer} className={styles.footerNav}>
            <div>
              <h2>{d.footer.product}</h2>
              <ul>
                <li>
                  <Link href={p('/features')}>{d.nav.features}</Link>
                </li>
                <li>
                  <Link href={p('/pricing')}>{d.nav.pricing}</Link>
                </li>
                <li>
                  <Link href={p('/login')}>{d.common.signIn}</Link>
                </li>
              </ul>
            </div>
            <div>
              <h2>{d.footer.learn}</h2>
              <ul>
                <li>
                  <Link href={p('/exercises')}>{d.nav.exercises}</Link>
                </li>
                <li>
                  <Link href={p('/foods')}>{d.nav.foods}</Link>
                </li>
                <li>
                  <Link href={p('/blog')}>{d.nav.blog}</Link>
                </li>
              </ul>
            </div>
            <div>
              <h2>{d.footer.legal}</h2>
              <ul>
                <li>
                  <Link href={p('/legal/privacy-notice')}>{d.footer.privacy}</Link>
                </li>
                <li>
                  <Link href={p('/legal/terms')}>{d.footer.terms}</Link>
                </li>
                <li>
                  <Link href={p('/legal/health-disclaimer')}>{d.footer.disclaimer}</Link>
                </li>
                <li>
                  <Link href={p('/delete-account')}>{d.footer.deleteAccount}</Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>
        <div className={styles.footerBottom}>
          <p>{d.common.notMedicalAdvice}</p>
          <p>{d.footer.sources}</p>
          <p>{fmt(d.footer.rights, { year })}</p>
        </div>
      </div>
    </footer>
  );
}
