'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '../Icon';
import styles from './app.module.css';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
}

/** Dashboard navigation; marks the current section for assistive tech. */
export function AppNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname() ?? '';
  // English pages are served from /en internally; compare against the public URL.
  const current = pathname.replace(/^\/en(?=\/|$)/, '');
  const active = (href: string) =>
    href.endsWith('/app') ? current === href : current === href || current.startsWith(`${href}/`);
  return (
    <nav aria-label={label} className={styles.nav}>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={active(item.href) ? 'page' : undefined} className={styles.navLink}>
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
              {item.badge ? (
                <span className={styles.navBadge} aria-label={`(${item.badge})`}>
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
