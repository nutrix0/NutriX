import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pill } from '@/components/ui';
import { SettingsGroup, SettingsRow } from '@/features/profile/SettingsRow';
import { useEntitlement } from '../entitlement';

/** Profile → Premium, with the plan's state as the hint. */
export function PremiumRow() {
  const { t } = useTranslation('billing');
  const { premium } = useEntitlement();
  return (
    <SettingsGroup title={t('overline')}>
      <SettingsRow
        icon="sparkles-outline"
        title={t('title')}
        hint={premium ? t('status.premiumHint') : t('status.freeHint')}
        onPress={() => router.push('/premium')}
        trailing={premium ? <Pill tone="accent" label={t('status.badge')} /> : undefined}
      />
    </SettingsGroup>
  );
}

/** Small "Premium" badge for the profile header; nothing for free users. */
export function PremiumBadge() {
  const { t } = useTranslation('billing');
  const { premium } = useEntitlement();
  return premium ? <Pill tone="accent" label={t('status.badge')} /> : null;
}
