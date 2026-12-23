import { useTranslation } from 'react-i18next';
import { config } from '@/lib/config';
import { describeAuthError } from './apiErrors';

/** Turns an API failure into a banner message and per-field messages. */
export function useAuthError(err: unknown): { banner: string | null; fields: Record<string, string> } {
  const { t } = useTranslation('auth');
  if (!err) return { banner: null, fields: {} };
  const d = describeAuthError(err);
  let banner = d.key ? t(`apiErrors.${d.key}`) : d.message;
  // A suspended account can't reach in-app support, so point to the public address when there is one.
  if (d.key === 'suspended' && config.supportEmail)
    banner = `${banner} ${t('apiErrors.suspendedContact', { email: config.supportEmail })}`;
  return { banner, fields: d.fields };
}
