import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, Loading, Notice, Text } from '@/components/ui';
import { useGrantHealthConsent, useLegalDoc, type ConsentState } from './api';

/**
 * Asks for explicit consent to process health answers (DPDP). Declining is allowed:
 * workouts then stay at a gentle intensity until the questions are answered.
 */
export function ConsentCard({ consent, onDecline }: { consent: ConsentState; onDecline?: () => void }) {
  const { t } = useTranslation(['health', 'common']);
  const grant = useGrantHealthConsent();
  const [showNotice, setShowNotice] = useState(false);
  const notice = useLegalDoc('privacy-notice', showNotice);
  return (
    <Card>
      <Text variant="heading">{t('health:consent.title')}</Text>
      <Text>{t('health:consent.body')}</Text>
      <View style={{ gap: 4 }}>
        {(t('health:consent.points', { returnObjects: true }) as string[]).map((p) => (
          <Text key={p} variant="caption">
            • {p}
          </Text>
        ))}
      </View>
      {consent.needsReconsent ? <Notice tone="info">{t('health:consent.updated')}</Notice> : null}
      <Button
        variant="ghost"
        size="sm"
        title={showNotice ? t('health:consent.hideNotice') : t('health:consent.readNotice')}
        onPress={() => setShowNotice((s) => !s)}
      />
      {showNotice ? (
        notice.isPending ? (
          <Loading />
        ) : notice.data ? (
          <View style={{ gap: 6 }}>
            {notice.data.status === 'draft' ? <Notice tone="warning">{t('health:consent.draftNotice')}</Notice> : null}
            <Text variant="caption">{notice.data.content}</Text>
          </View>
        ) : (
          <Notice tone="danger">{errorMessage(notice.error, t)}</Notice>
        )
      ) : null}
      {grant.isError ? <Notice tone="danger">{errorMessage(grant.error, t)}</Notice> : null}
      <Button
        title={t('health:consent.agree')}
        loading={grant.isPending}
        onPress={() => grant.mutate(consent.currentNoticeVersion)}
      />
      {onDecline ? <Button title={t('health:consent.decline')} variant="secondary" onPress={onDecline} /> : null}
      <Text variant="caption" color="textMuted">
        {t('health:consent.withdraw')}
      </Text>
    </Card>
  );
}
