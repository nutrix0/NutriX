import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, ErrorState, Loading, ProgressBar, Screen, Text } from '@/components/ui';
import { approxKcal, formatGrams, formatNumber, fraction } from '@/features/nutrition/format';
import { dateLabel } from '@/features/nutrition/labels';
import { useNutritionHistory } from '@/features/nutrition/queries';
import { addDays, localDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';

const DAYS = 14;

/** The last two weeks: what was eaten vs target per day (tap a day to open it). */
export default function NutritionHistoryScreen() {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const { colors } = useTheme();
  const lang = i18n.language;
  const today = localDate();
  const from = addDays(today, -(DAYS - 1));
  const q = useNutritionHistory(from, today);

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <Stack.Screen options={{ title: t('history.title') }} />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Card>
          <Text variant="caption" color="textMuted">
            {t('history.explain', { days: DAYS })}
          </Text>
          {Array.from({ length: DAYS }, (_, i) => addDays(today, -i)).map((date) => {
            const d = q.data.days.find((x) => x.localDate === date);
            const kcalTarget = q.data.targets?.kcal ?? null;
            const proteinTarget = q.data.targets?.proteinG ?? 0;
            const kcal = d?.totals.kcal ?? (q.data.display.showCalorieNumbers ? 0 : null);
            const protein = d?.totals.proteinG ?? 0;
            const summary = [
              kcal !== null
                ? `${approxKcal(kcal, d?.uncertaintyPct ?? 0, lang)}${kcalTarget ? ` / ${formatNumber(kcalTarget, lang)}` : ''} kcal`
                : null,
              t('entry.protein', { g: formatGrams(protein, lang) }),
              d?.waterMl ? `${formatNumber(d.waterMl, lang)} ml` : null,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${dateLabel(t, date, today, lang)}: ${d?.entries ? summary : t('history.nothing')}`}
                onPress={() => router.navigate({ pathname: '/diet', params: { date } })}
                style={[styles.row, { borderColor: colors.border }]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="label">{dateLabel(t, date, today, lang)}</Text>
                  <Text variant="caption" color="textMuted">
                    {d?.entries ? t('history.entries', { count: d.entries }) : t('history.nothing')}
                  </Text>
                </View>
                {d?.entries ? (
                  <>
                    <Text variant="caption">{summary}</Text>
                    {kcal !== null && kcalTarget ? (
                      <ProgressBar value={fraction(kcal, kcalTarget)} label={t('summary.energy')} />
                    ) : proteinTarget > 0 ? (
                      <ProgressBar value={fraction(protein, proteinTarget)} label={t('macros.protein')} />
                    ) : null}
                  </>
                ) : null}
              </Pressable>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { gap: 6, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth } });
