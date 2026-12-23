import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { useCurrentTargets } from './api';
import { formatInt, mlToLitres } from './format';
import { Metric } from './TargetsSummary';

/** Compact daily targets for the Today tab. Opens the full targets screen. */
export function TargetsCard() {
  const { t, i18n } = useTranslation(['targets', 'common']);
  const router = useRouter();
  const { colors } = useTheme();
  const q = useCurrentTargets();
  const lang = i18n.language;
  const open = () => router.push('/targets');

  if (q.isPending) {
    return (
      <Card accessibilityLabel={t('targets:cardTitle')}>
        <Text variant="heading">{t('targets:cardTitle')}</Text>
        <ActivityIndicator color={colors.primary} />
      </Card>
    );
  }
  if (q.isError) {
    return (
      <Card>
        <Text variant="heading">{t('targets:cardTitle')}</Text>
        <Text variant="caption" color="textMuted">
          {errorMessage(q.error, t)}
        </Text>
        <Button size="sm" variant="secondary" title={t('common:actions.retry')} onPress={() => void q.refetch()} />
      </Card>
    );
  }
  if (!q.data) {
    return (
      <Card>
        <Text variant="heading">{t('targets:cardTitle')}</Text>
        <Text variant="caption" color="textMuted">
          {t('targets:none')}
        </Text>
      </Card>
    );
  }

  const { energy, macros, waterMl, display } = q.data;
  return (
    <Card onPress={open} accessibilityLabel={t('targets:cardOpen')}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="heading">{t('targets:cardTitle')}</Text>
        <Text variant="label" color="primary">
          {t('common:actions.seeAll')}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {display.showCalorieNumbers ? (
          <Metric
            label={t('targets:calories')}
            value={formatInt(energy.calories, lang)}
            unit={t('common:units.kcal')}
          />
        ) : null}
        <Metric label={t('targets:protein')} value={formatInt(macros.proteinG, lang)} unit={t('common:units.g')} />
        <Metric label={t('targets:water')} value={mlToLitres(waterMl, lang)} unit={t('targets:litres')} />
      </View>
      {!q.data.safety.healthQuestionnaireAnswered ? (
        <Text variant="caption" color="textMuted">
          {t('targets:answerHealth')}
        </Text>
      ) : null}
    </Card>
  );
}
