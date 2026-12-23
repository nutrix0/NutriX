import Link from 'next/link';
import styles from './chrome.module.css';

/** Wordmark: serif “NutriX” with a brass rule, as on the app icon. */
/** The visible word is the link's name (an aria-label would differ from it: WCAG 2.5.3). */
export function Logo({ href }: { href: string }) {
  return (
    <Link href={href} className={styles.logo}>
      <span className={styles.logoMark} aria-hidden="true">
        N
      </span>
      <span className={styles.logoWord}>
        Nutri<span className={styles.logoX}>X</span>
      </span>
    </Link>
  );
}
