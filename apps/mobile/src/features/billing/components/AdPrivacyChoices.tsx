import { useTranslation } from 'react-i18next';
import { Button, Card, Text } from '@/components/ui';
import { showAdPrivacyOptions, useAdPrivacyOptions } from '../consent';

/** Google's ad consent form, for users in regions where it must be reachable at any time (EEA, UK, …). */
export function AdPrivacyChoices() {
  const { t } = useTranslation('billing');
  const required = useAdPrivacyOptions();
  if (required.data !== true) return null;
  return (
    <Card>
      <Text variant="label">{t('ads.privacyChoices')}</Text>
      <Text variant="caption" color="textMuted">
        {t('ads.privacyChoicesHint')}
      </Text>
      <Button
        title={t('ads.privacyChoices')}
        variant="secondary"
        size="sm"
        onPress={() => void showAdPrivacyOptions()}
      />
    </Card>
  );
}
