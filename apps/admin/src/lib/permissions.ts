/** Sections of the dashboard and the permission that shows each one (the API enforces them too). */
export type Permission =
  | 'users:read'
  | 'users:pii:read'
  | 'users:write'
  | 'roles:write'
  | 'subscriptions:read'
  | 'subscriptions:refund'
  | 'content:write'
  | 'content:publish'
  | 'ai:costs:read'
  | 'config:write'
  | 'support:tickets'
  | 'analytics:read'
  | 'audit:read';

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Any one of these shows the section. */
  anyOf: Permission[];
}

export const NAV: NavItem[] = [
  { href: '/', label: 'Overview', icon: 'chart', anyOf: ['analytics:read'] },
  { href: '/users', label: 'Users', icon: 'users', anyOf: ['users:read'] },
  { href: '/billing', label: 'Billing', icon: 'card', anyOf: ['subscriptions:read'] },
  { href: '/content', label: 'Content', icon: 'book', anyOf: ['content:write'] },
  { href: '/ai', label: 'AI', icon: 'spark', anyOf: ['ai:costs:read'] },
  { href: '/settings', label: 'Settings', icon: 'sliders', anyOf: ['config:write'] },
  { href: '/campaigns', label: 'Campaigns', icon: 'megaphone', anyOf: ['users:write'] },
  { href: '/support', label: 'Support', icon: 'chat', anyOf: ['support:tickets'] },
  { href: '/audit', label: 'Audit log', icon: 'shield', anyOf: ['audit:read'] },
  { href: '/staff', label: 'Staff', icon: 'key', anyOf: ['roles:write'] },
];

export const can = (perms: readonly string[], p: Permission) => perms.includes(p);

export const visibleNav = (perms: readonly string[]) => NAV.filter((n) => n.anyOf.some((p) => perms.includes(p)));

/** Where to land after sign-in: the first section this person can open (Overview needs analytics). */
export const homeFor = (perms: readonly string[]) => visibleNav(perms)[0]?.href ?? '/account';

/** True when `path` belongs to the nav item (for the active state). */
export const isActive = (href: string, path: string) =>
  href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
