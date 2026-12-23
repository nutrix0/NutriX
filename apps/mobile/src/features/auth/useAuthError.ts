import { useTranslation } from 'react-i18next';
import { describeAuthError } from './apiErrors';

/** Turns an API failure into a banner message and per-field messages. */
export function useAuthError(err: unknown): { banner: string | null; fields: Record<string, string> } {
  const { t } = useTranslation('auth');
  if (!err) return { banner: null, fields: {} };
  const d = describeAuthError(err);
  const banner = d.key ? t(`apiErrors.${d.key}`) : d.message;
  return { banner, fields: d.fields };
}
