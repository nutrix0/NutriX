import type { Metadata } from 'next';
import { logout } from '@/actions/auth';
import { cancelDeletion } from '@/actions/privacy';
import { AppNav, type NavItem } from '@/components/app/AppNav';
import { LangSwitch } from '@/components/LangSwitch';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ActionForm } from '@/components/forms/ActionForm';
import { SubmitButton } from '@/components/forms/SubmitButton';
import { fmt, getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { getEntitlement } from '@/lib/billing-api';
import { date } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import styles from '@/components/app/app.module.css';
import billing from '@/components/billing/billing.module.css';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({ children, params }: LayoutProps<'/[lang]/app'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const me = await getMe(locale);
  const unread = await authed(
    locale,
    async (api) => (await api.GET('/v1/notifications/unread-count')).data?.unreadCount ?? 0,
  ).catch(() => 0);
  // The badge is a nicety: if billing can't be reached the dashboard still renders.
  const premium = await getEntitlement(locale)
    .then((e) => e.tier === 'premium')
    .catch(() => false);
  const p = (path: string) => localePath(locale, path);
  const n = d.app.nav;
  const items: NavItem[] = [
    { href: p('/app'), label: n.today, icon: 'calendar' },
    { href: p('/app/workouts'), label: n.workouts, icon: 'dumbbell' },
    { href: p('/app/meals'), label: n.meals, icon: 'bowl' },
    { href: p('/app/food'), label: n.food, icon: 'target' },
    { href: p('/app/progress'), label: n.progress, icon: 'chart' },
    { href: p('/app/reports'), label: n.reports, icon: 'download' },
    { href: p('/app/inbox'), label: n.inbox, icon: 'bell', badge: unread },
    { href: p('/app/billing'), label: n.billing, icon: 'card' },
    { href: p('/app/privacy'), label: n.privacy, icon: 'shield' },
    { href: p('/app/settings'), label: n.settings, icon: 'lock' },
    { href: p('/app/help'), label: n.help, icon: 'chat' },
  ];
  const themeLabels = {
    theme: d.common.theme,
    system: d.common.themeSystem,
    light: d.common.themeLight,
    dark: d.common.themeDark,
  };
  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <Logo href={p('/app')} />
          {premium ? <span className={billing.premiumBadge}>{d.app.billing.premiumBadge}</span> : null}
        </div>
        <AppNav items={items} label={n.label} />
        <div className={styles.sidebarFoot}>
          <p className={styles.who}>{fmt(d.app.signedInAs, { email: me.email })}</p>
          <div className={styles.footRow}>
            <LangSwitch locale={locale} label={d.common.language} />
            <ThemeToggle labels={themeLabels} />
            <form action={logout.bind(null, locale)} className={styles.signOut}>
              <SubmitButton className="btn btn-secondary btn-sm" pendingLabel={d.common.loading}>
                {d.common.signOut}
              </SubmitButton>
            </form>
          </div>
        </div>
      </aside>
      <main id="main" className={styles.main}>
        <div className={styles.content}>
          {me.deletionScheduledFor ? (
            <div className={`notice notice-danger ${styles.banner}`} role="status">
              <div>
                <p>
                  <strong>{fmt(d.app.privacy.scheduled, { date: date(locale, me.deletionScheduledFor) })}</strong>{' '}
                  {d.app.privacy.scheduledBody}
                </p>
                <ActionForm action={cancelDeletion.bind(null, locale)} messageFirst={false}>
                  <SubmitButton className="btn btn-primary btn-sm" pendingLabel={d.common.saving}>
                    {d.app.privacy.cancelDeletion}
                  </SubmitButton>
                </ActionForm>
              </div>
            </div>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}
