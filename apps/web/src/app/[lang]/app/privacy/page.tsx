import Link from 'next/link';
import { data } from '@nutrix/api';
import { Icon } from '@/components/Icon';
import { PageTitle } from '@/components/app/PageTitle';
import { ConsentToggle, DeletionForm } from '@/components/app/PrivacyForms';
import { fmt, getDict, labels } from '@/i18n';
import { authed } from '@/lib/auth/session';
import { date } from '@/lib/format';
import { isLocale, localePath, type Locale } from '@/lib/locale';
import { getMe } from '@/lib/me';
import { PLAY_SUBSCRIPTIONS_URL, hasRenewingSubscription } from '@/lib/billing';
import { getEntitlement } from '@/lib/billing-api';
import styles from '@/components/app/app.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/app/privacy'>) {
  const { lang } = await params;
  return { title: getDict(isLocale(lang) ? lang : 'en').app.privacy.title };
}

/** Purposes whose feature isn't live yet (same list as the app); the choice is still recorded. */
const NOT_LIVE = ['ai_processing', 'ai_memory', 'marketing_push', 'personalized_ads'];

export default async function PrivacyPage({ params, searchParams }: PageProps<'/[lang]/app/privacy'>) {
  const { lang } = await params;
  const sp = await searchParams;
  const locale: Locale = isLocale(lang) ? lang : 'en';
  const d = getDict(locale);
  const t = d.app.privacy;
  const lbl = labels(locale);
  const text = lbl.privacyText;
  const me = await getMe(locale);
  const [{ consents }, deletion] = await authed(
    locale,
    (api) => Promise.all([api.GET('/v1/privacy/consents').then(data), api.GET('/v1/privacy/deletion').then(data)]),
    '/app/privacy',
  );
  // If billing can't be reached, show no warning rather than block the privacy centre.
  const entitlement = await getEntitlement(locale).catch(() => null);
  const renewing = hasRenewingSubscription(entitlement) ? entitlement?.source : null;
  const p = (path: string) => localePath(locale, path);
  const consentText = lbl.consents as Record<string, { title: string; body: string }>;
  return (
    <>
      <PageTitle title={t.title} lead={t.lead} />
      {sp.download ? (
        <p className="notice notice-danger" role="alert">
          {sp.download === 'busy' ? d.auth.errors.rateLimited : t.exportUnavailable}
        </p>
      ) : null}
      <div className={styles.grid}>
        <section className={`${styles.panel} ${styles.span8}`} aria-labelledby="consents">
          <h2 id="consents">{t.consentsTitle}</h2>
          <p className="muted">{text.intro}</p>
          <ul className={styles.list}>
            {consents.map((c) => {
              const info = consentText[c.purpose] ?? { title: c.purpose, body: '' };
              return (
                <li key={c.purpose}>
                  <div className={styles.listMain}>
                    <strong>
                      {info.title}{' '}
                      <span className={`pill ${c.granted ? 'pill-success' : ''}`}>
                        {c.granted ? t.granted : t.notGranted}
                      </span>
                    </strong>
                    <span>{info.body}</span>
                    {c.required ? <span className="muted"> {t.required}</span> : null}
                    {NOT_LIVE.includes(c.purpose) ? <span className="muted"> {text.comingSoon}</span> : null}
                    {c.granted && c.updatedAt ? (
                      <span className="muted">
                        {' '}
                        · {fmt(t.grantedOn, { date: date(locale, c.updatedAt.slice(0, 10)) })}
                      </span>
                    ) : null}
                    {c.needsReconsent ? <span className="notice notice-warning">{text.updatedNotice}</span> : null}
                  </div>
                  {c.required && !c.needsReconsent ? (
                    <Link href={p(c.purpose === 'terms' ? '/legal/terms' : '/legal/privacy-notice')}>
                      {d.common.read}
                    </Link>
                  ) : c.needsReconsent && c.granted ? (
                    <ConsentToggle
                      locale={locale}
                      purpose={c.purpose}
                      granted={false}
                      noticeVersion={c.currentNoticeVersion}
                      confirmText=""
                      l={{ grant: text.reaccept, withdraw: t.withdraw, pending: d.common.saving, title: info.title }}
                    />
                  ) : (
                    <ConsentToggle
                      locale={locale}
                      purpose={c.purpose}
                      granted={c.granted}
                      noticeVersion={c.currentNoticeVersion}
                      confirmText={
                        c.purpose === 'health_data_processing' ? text.confirmWithdrawHealth : text.confirmWithdraw
                      }
                      l={{ grant: t.grant, withdraw: t.withdraw, pending: d.common.saving, title: info.title }}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <div className={`${styles.span4} ${styles.stack}`}>
          <section className={styles.panel} aria-labelledby="export">
            <h2 id="export">{t.exportTitle}</h2>
            <p className="muted">{t.exportBody}</p>
            <a href={p('/app/download/my-data')} className="btn btn-primary btn-sm" download>
              <Icon name="download" size={18} /> {t.exportButton}
            </a>
          </section>

          <section className={`${styles.panel} ${styles.dangerZone}`} aria-labelledby="delete">
            <h2 id="delete">{t.deleteTitle}</h2>
            {deletion.status === 'scheduled' ? (
              <p>
                <strong>{fmt(t.scheduled, { date: date(locale, deletion.scheduledFor.slice(0, 10)) })}</strong>{' '}
                {t.scheduledBody}
              </p>
            ) : (
              <>
                <p className="muted">{t.deleteBody}</p>
                {renewing === 'play' ? (
                  <p className="notice notice-warning" role="note">
                    <span>
                      {t.subscriptionWarningPlay}{' '}
                      <a href={PLAY_SUBSCRIPTIONS_URL} target="_blank" rel="noreferrer">
                        {d.app.billing.playLink}
                      </a>
                    </span>
                  </p>
                ) : renewing === 'razorpay' ? (
                  <p className="notice notice-warning" role="note">
                    <span>
                      {t.subscriptionWarningWeb} <Link href={p('/app/billing')}>{d.app.billing.title}</Link>
                    </span>
                  </p>
                ) : null}
                <DeletionForm
                  locale={locale}
                  hasPassword={me.hasPassword}
                  l={{
                    password: t.deletePassword,
                    code: d.auth.code,
                    sendCode: t.sendCode,
                    useCode: t.useCode,
                    usePassword: t.usePassword,
                    confirm: t.confirmDelete,
                    submit: t.deleteButton,
                    pending: d.common.saving,
                    finalConfirm: t.deleteBody,
                  }}
                />
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
