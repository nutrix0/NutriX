import Link from 'next/link';
import styles from './chrome.module.css';

/** Wordmark: serif “NutriX” with a brass rule, as on the app icon. */
export function Logo({ href, label = 'NutriX' }: { href: string; label?: string }) {
  return (
    <Link href={href} className={styles.logo} aria-label={label}>
      <span className={styles.logoMark} aria-hidden="true">
        N
      </span>
      <span className={styles.logoWord}>
        Nutri<span className={styles.logoX}>X</span>
      </span>
    </Link>
  );
}
