import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card, Notice, Text } from '@/components/ui';
import type { SafetyAssessment } from './api';

/** Plain-language summary of the safety screening. Calm, factual, no alarm. */
export function AssessmentView({ assessment }: { assessment: SafetyAssessment }) {
  const { t } = useTranslation(['health', 'common']);
  const tone = assessment.riskLevel === 'high' ? 'warning' : assessment.riskLevel === 'moderate' ? 'info' : 'success';
  return (
    <View style={{ gap: 12 }}>
      <Notice tone={tone} title={t(`health:risk.${assessment.riskLevel}.title`)}>
        {t(`health:risk.${assessment.riskLevel}.body`)}
      </Notice>
      {assessment.requiresClearance ? (
        <Card tone="soft">
          <Text variant="label">{t('health:assessment.clearanceTitle')}</Text>
          <Text variant="caption">{assessment.clearanceMessage ?? t('health:assessment.clearanceDefault')}</Text>
        </Card>
      ) : null}
      {assessment.referrals.map((r) => (
        <Card key={r.code} tone="soft">
          <Text variant="label">{t(`health:referrals.${r.code}`)}</Text>
          <Text variant="caption">{r.message}</Text>
        </Card>
      ))}
      {assessment.constraintTags.length > 0 ? (
        <Card>
          <Text variant="label">{t('health:assessment.adjustmentsTitle')}</Text>
          {assessment.constraintTags.map((tag) => (
            <Text key={tag} variant="caption">
              • {t(`health:tags.${tag}`, { defaultValue: tag.replace(/_/g, ' ') })}
            </Text>
          ))}
        </Card>
      ) : null}
      <Text variant="caption" color="textMuted">
        {t('common:disclaimer')}
      </Text>
    </View>
  );
}
