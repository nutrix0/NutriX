'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { localePath, splitLocale, type Locale } from '@/lib/locale';
import styles from './chrome.module.css';

/** Links to the same page in the other language. */
export function LangSwitch({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? '/';
  // Inside the app router the English tree is mounted at /en (rewritten from /), so strip it too.
  const { path } = splitLocale(pathname.replace(/^\/en(?=\/|$)/, '') || '/');
  const other: Locale = locale === 'en' ? 'hi' : 'en';
  return (
    <Link
      href={localePath(other, path)}
      hrefLang={other}
      lang={other}
      className={styles.langLink}
      aria-label={`${label}: ${other === 'hi' ? 'हिन्दी' : 'English'}`}
      prefetch={false}
    >
      {other === 'hi' ? 'हिन्दी' : 'English'}
    </Link>
  );
}
