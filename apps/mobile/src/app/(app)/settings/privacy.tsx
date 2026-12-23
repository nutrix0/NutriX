import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { AdPrivacyChoices } from '@/features/billing/components/AdPrivacyChoices';
import {
  formatDateTime,
  useConsents,
  useUpdateConsent,
  type ConsentPurpose,
  type ConsentState,
} from '@/features/profile/hooks';

/** Purposes whose feature hasn't launched yet: the choice is stored and applied at launch. */
const NOT_LIVE: readonly ConsentPurpose[] = ['ai_processing', 'ai_memory', 'marketing_push', 'personalized_ads'];

function ConsentCard({ consent }: { consent: ConsentState }) {
  const { t } = useTranslation('profile');
  const update = useUpdateConsent();
  const [confirming, setConfirming] = useState(false);
  const p = consent.purpose;

  const set = (granted: boolean) => {
    setConfirming(false);
    update.mutate({ purpose: p, granted, noticeVersion: consent.currentNoticeVersion });
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text variant="label" style={{ flex: 1 }}>
          {t(`privacy.purposes.${p}.title`)}
        </Text>
        <Text variant="caption" color={consent.required ? 'textMuted' : consent.granted ? 'primary' : 'textMuted'}>
          {consent.required ? t('privacy.required') : consent.granted ? t('privacy.on') : t('privacy.off')}
        </Text>
      </View>
      <Text variant="caption" color="textMuted">
        {t(`privacy.purposes.${p}.body`)}
      </Text>
      {NOT_LIVE.includes(p) ? (
        <Text variant="caption" color="textMuted">
          {t('privacy.comingSoon')}
        </Text>
      ) : null}
      {consent.updatedAt ? (
        <Text variant="caption" color="textMuted">
          {t('privacy.lastChanged', { date: formatDateTime(consent.updatedAt) })}
        </Text>
      ) : null}
      {consent.needsReconsent ? <Notice tone="warning">{t('privacy.updatedNotice')}</Notice> : null}
      {update.isError ? <Notice tone="danger">{errorMessage(update.error, t)}</Notice> : null}

      {confirming ? (
        <View style={{ gap: 8 }}>
          <Notice tone="warning">
            {p === 'health_data_processing' ? t('privacy.confirmWithdrawHealth') : t('privacy.confirmWithdraw')}
          </Notice>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={t('common:actions.cancel')}
              variant="secondary"
              size="sm"
              onPress={() => setConfirming(false)}
            />
            <Button title={t('privacy.turnOff')} variant="danger" size="sm" onPress={() => set(false)} />
          </View>
        </View>
      ) : consent.required ? (
        consent.needsReconsent ? (
          <Button title={t('privacy.reaccept')} size="sm" loading={update.isPending} onPress={() => set(true)} />
        ) : null
      ) : consent.granted && !consent.needsReconsent ? (
        <Button
          title={t('privacy.turnOff')}
          variant="secondary"
          size="sm"
          loading={update.isPending}
          onPress={() => setConfirming(true)}
        />
      ) : (
        <Button
          title={consent.needsReconsent ? t('privacy.reaccept') : t('privacy.turnOn')}
          size="sm"
          loading={update.isPending}
          onPress={() => set(true)}
        />
      )}
    </Card>
  );
}

export default function Privacy() {
  const { t } = useTranslation('profile');
  const consents = useConsents();
  return (
    <Screen refreshing={consents.isRefetching} onRefresh={() => void consents.refetch()}>
      <Stack.Screen options={{ title: t('privacy.title') }} />
      <Text color="textMuted">{t('privacy.intro')}</Text>
      <Button
        title={t('privacy.readNotice')}
        variant="ghost"
        onPress={() => router.push('/settings/legal/privacy-notice')}
      />
      {consents.isPending ? (
        <Loading />
      ) : consents.isError ? (
        <ErrorState error={consents.error} onRetry={() => void consents.refetch()} />
      ) : (
        // Optional choices first; required ones (terms, privacy notice) at the end.
        [...consents.data]
          .sort((a, b) => Number(a.required) - Number(b.required))
          .map((c) => <ConsentCard key={c.purpose} consent={c} />)
      )}
      <AdPrivacyChoices />
    </Screen>
  );
}
