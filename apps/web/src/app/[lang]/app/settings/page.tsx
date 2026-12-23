import { data } from '@nutrix/api';
import { logoutAll } from '@/actions/auth';
import { revokeSession } from '@/actions/app';
import { PageTitle } from '@/components/app/PageTitle';
import { PasswordForm, PreferencesForm } from '@/components/app/SettingsForms';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { SubmitButton } from '@/components/forms/SubmitButton';
import { fmt, getDict } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date, dateTime } from '@/lib/format';
import { isLocale, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import { describeAgent } from '@/lib/user-agent';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/settings'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.settings.title };
}

export default async function SettingsPage({ params }: PageProps<'/[lang]/app/settings'>) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.settings;
  const me = await getMe(locale);
  const { sessions } = await authed(locale, async (api) => data(await api.GET('/v1/auth/sessions')), '/app/settings');

  const sessionRow = (s: (typeof sessions)[number]) => {
    return (
      <li key={s.id}>
        <div className={styles.listMain}>
          <strong>
            {describeAgent(s.userAgent, s.device?.platform) ?? t.unknownDevice}
            {s.current ? <span className="pill pill-success"> {t.thisDevice}</span> : null}
          </strong>
          <span className="muted">{fmt(t.lastUsed, { date: dateTime(locale, s.lastUsedAt, me.timezone) })}</span>
        </div>
        {!s.current ? (
          <form action={revokeSession.bind(null, locale, s.id)}>
            <SubmitButton className="btn btn-ghost btn-sm" pendingLabel={d.common.saving}>
              {t.revoke}
              <span className="visually-hidden">
                : {describeAgent(s.userAgent, s.device?.platform) ?? t.unknownDevice}
              </span>
            </SubmitButton>
          </form>
        ) : null}
      </li>
    );
  };
  const sorted = [...sessions].sort(
    (a, b) => Number(b.current) - Number(a.current) || b.lastUsedAt.localeCompare(a.lastUsedAt),
  );
  return (
    <>
      <PageTitle title={t.title} lead={t.editProfileInApp} />
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="account">
          <h2 id="account">{t.profileTitle}</h2>
          <dl className={styles.list}>
            <div className={styles.dlRow}>
              <dt>{t.email}</dt>
              <dd>
                {me.email}{' '}
                <span className={`pill ${me.emailVerified ? 'pill-success' : ''}`}>
                  {me.emailVerified ? t.verified : t.notVerified}
                </span>
              </dd>
            </div>
            <div className={styles.dlRow}>
              <dt>{t.memberSinceLabel}</dt>
              <dd>{date(locale, me.createdAt.slice(0, 10))}</dd>
            </div>
          </dl>
          <h3>{t.preferences}</h3>
          <PreferencesForm
            locale={locale}
            current={{ locale: me.locale, units: me.units, timezone: me.timezone }}
            l={{
              title: t.preferences,
              language: t.language,
              units: t.units,
              metric: t.metric,
              imperial: t.imperial,
              timezone: t.timezone,
              timezoneHelp: t.timezoneHelp,
              save: d.common.save,
              pending: d.common.saving,
            }}
          />
        </section>

        <section className={`${styles.panel} ${styles.span6}`} aria-labelledby="password">
          <h2 id="password">{t.passwordTitle}</h2>
          {me.hasPassword ? (
            <PasswordForm
              locale={locale}
              l={{
                title: t.passwordTitle,
                current: t.currentPassword,
                next: t.newPassword,
                help: d.auth.passwordHelp,
                save: t.passwordTitle,
                pending: d.common.saving,
              }}
            />
          ) : (
            <p className="muted">{t.noPassword}</p>
          )}
        </section>

        <section className={`${styles.panel} ${styles.span12}`} aria-labelledby="sessions">
          <div className={styles.panelHead}>
            <h2 id="sessions">{t.sessionsTitle}</h2>
            <form action={logoutAll.bind(null, locale)}>
              <ConfirmButton
                confirm={t.signOutAllHelp}
                pendingLabel={d.common.saving}
                className="btn btn-danger btn-sm"
              >
                {t.signOutAll}
              </ConfirmButton>
            </form>
          </div>
          <ul className={styles.list}>{sorted.slice(0, 5).map(sessionRow)}</ul>
          {sorted.length > 5 ? (
            <details className={styles.details}>
              <summary>{fmt(t.moreSessions, { n: sorted.length - 5 })}</summary>
              <ul className={styles.list}>{sorted.slice(5).map(sessionRow)}</ul>
            </details>
          ) : null}
          <p className="muted">{t.signOutAllHelp}</p>
        </section>
      </div>
    </>
  );
}
