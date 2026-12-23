'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActive, type NavItem } from '@/lib/permissions';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export function Sidebar({
  items,
  email,
  role,
  signOut,
}: {
  items: NavItem[];
  email: string;
  role: string;
  signOut: () => Promise<void>;
}) {
  const path = usePathname();
  return (
    <nav className="sidebar" aria-label="Dashboard">
      <Link href="/" className="brand">
        <Logo />
        <span>
          NutriX
          <br />
          <small>Staff</small>
        </span>
      </Link>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="nav-link"
          aria-current={isActive(item.href, path) ? 'page' : undefined}
        >
          <Icon name={item.icon} />
          {item.label}
        </Link>
      ))}
      <Link href="/account" className="nav-link" aria-current={isActive('/account', path) ? 'page' : undefined}>
        <Icon name="user" />
        My account
      </Link>
      <div className="sidebar-foot">
        <div>
          Signed in as
          <br />
          <strong>{email}</strong>
          <br />
          {role.replace('_', ' ')}
        </div>
        <div className="row">
          <ThemeToggle />
          <form action={signOut}>
            <button type="submit" className="btn-ghost btn-sm">
              <Icon name="out" size={16} />
              Sign out
            </button>
          </form>
        </div>
      </div>
    </nav>
  );
}
