import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { dateLabel, musclesText, reasonText, recordValue } from '@/features/workouts/labels';
import { useExercise, useExerciseHistory } from '@/features/workouts/queries';
import type { ExclusionReason, ExerciseSummary } from '@/features/workouts/types';
import { useTheme } from '@/theme/ThemeProvider';
import { localDate } from '@/lib/dates';

function Bullets({ title, items, numbered }: { title: string; items: string[]; numbered?: boolean }) {
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="heading">{title}</Text>
      {items.map((s, i) => (
        <Text key={i}>
          {numbered ? `${i + 1}. ` : '• '}
          {s}
        </Text>
      ))}
    </View>
  );
}

function Related({ title, items }: { title: string; items: ExerciseSummary[] }) {
  const { colors, radius } = useTheme();
  if (!items.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text variant="heading">{title}</Text>
      <View style={styles.wrap}>
        {items.map((e) => (
          <Text
            key={e.id}
            variant="label"
            color="primary"
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/workout/exercise/[idOrSlug]', params: { idOrSlug: e.slug } })}
            style={[styles.chip, { borderColor: colors.border, borderRadius: radius.pill }]}
          >
            {e.name}
          </Text>
        ))}
      </View>
    </View>
  );
}

export default function ExerciseScreen() {
  const { t, i18n } = useTranslation(['workouts', 'common']);
  const { colors } = useTheme();
  const { idOrSlug } = useLocalSearchParams<{ idOrSlug: string }>();
  const ex = useExercise(idOrSlug);
  const history = useExerciseHistory(idOrSlug);

  if (ex.isPending) return <Loading />;
  if (ex.isError) return <ErrorState error={ex.error} onRetry={() => void ex.refetch()} />;
  const e = ex.data;
  const reasons = e.reasons as ExclusionReason[];
  const safety = reasons.filter((r) => r.kind === 'contraindicated' || r.kind === 'impact');
  const practical = reasons.filter((r) => r.kind !== 'contraindicated' && r.kind !== 'impact');
  const equipment = e.equipment.length ? e.equipment.join(', ').replace(/_/g, ' ') : t('exercise.bodyweight');

  return (
    <Screen>
      <Stack.Screen options={{ title: e.name }} />
      <View style={{ gap: 4 }}>
        <Text variant="title">{e.name}</Text>
        <Text color="textMuted">{musclesText(t, e.primaryMuscles)}</Text>
        {e.secondaryMuscles.length ? (
          <Text variant="caption" color="textMuted">
            + {musclesText(t, e.secondaryMuscles)}
          </Text>
        ) : null}
        <Text variant="caption">
          {t('exercise.equipment')}: {equipment} · {t('exercise.difficulty', { n: e.difficulty })} ·{' '}
          {t(`exercise.impact.${e.impact}`)}
        </Text>
      </View>
      {e.safeForUser === false ? (
        <Notice tone="danger" title={t('exercise.notForYou')}>
          {safety.map((r) => reasonText(t, r)).join(' ')}
        </Notice>
      ) : null}
      {e.fitsSetup === false && practical.length ? (
        <Notice tone="warning" title={t('exercise.notInSetup')}>
          {practical.map((r) => reasonText(t, r)).join(' ')}
        </Notice>
      ) : null}
      {!e.media.thumbnailUrl && !e.media.videoUrl ? (
        <Text variant="caption" color="textMuted">
          {t('exercise.noMedia')}
        </Text>
      ) : null}
      <Bullets title={t('exercise.instructions')} items={e.instructions} numbered />
      <Bullets title={t('exercise.cues')} items={e.cues} />
      <Bullets title={t('exercise.mistakes')} items={e.commonMistakes} />
      <Related title={t('exercise.regressions')} items={e.regressions} />
      <Related title={t('exercise.progressions')} items={e.progressions} />
      <Related title={t('exercise.alternatives')} items={e.alternatives} />

      <Text variant="heading">{t('exercise.history')}</Text>
      {history.isPending ? (
        <Loading />
      ) : history.isError ? (
        <ErrorState error={history.error} onRetry={() => void history.refetch()} />
      ) : history.data.entries.length === 0 ? (
        <Text color="textMuted">{t('exercise.noHistory')}</Text>
      ) : (
        <>
          {history.data.records.length ? (
            <Card tone="primary">
              <Text variant="label">{t('exercise.records')}</Text>
              {history.data.records.map((r) => (
                <Text key={r.type} variant="caption">
                  {t(`records.${r.type}`)}: {recordValue(t, r)} ·{' '}
                  {dateLabel(localDate(new Date(r.achievedAt)), i18n.language)}
                </Text>
              ))}
            </Card>
          ) : null}
          <View
            accessibilityRole="list"
            style={{ borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}
          >
            <View style={[styles.tr, { borderColor: colors.border }]}>
              {[t('exercise.date'), t('exercise.best'), t('exercise.e1rm'), t('exercise.volume')].map((h) => (
                <Text key={h} variant="caption" color="textMuted" style={styles.td}>
                  {h}
                </Text>
              ))}
            </View>
            {history.data.entries.map((row) => {
              const working = row.sets.filter((s) => s.setType !== 'warmup');
              const best = working.reduce<(typeof working)[number] | null>(
                (b, s) =>
                  !b ||
                  (s.weightKg ?? 0) * (s.reps ?? 0) > (b.weightKg ?? 0) * (b.reps ?? 0) ||
                  (s.durationSec ?? 0) > (b.durationSec ?? 0)
                    ? s
                    : b,
                null,
              );
              const bestText = best
                ? best.reps !== null
                  ? `${best.weightKg ? `${best.weightKg}×` : ''}${best.reps}`
                  : best.durationSec !== null
                    ? `${best.durationSec}s`
                    : '–'
                : '–';
              return (
                <View key={row.sessionId} style={[styles.tr, { borderColor: colors.border }]} accessible>
                  <Text variant="caption" style={styles.td}>
                    {dateLabel(row.date, i18n.language)}
                  </Text>
                  <Text variant="caption" style={styles.td}>
                    {bestText}
                  </Text>
                  <Text variant="caption" style={styles.td}>
                    {row.bestE1rmKg !== null ? `${row.bestE1rmKg} ${t('common.kg')}` : '–'}
                  </Text>
                  <Text variant="caption" style={styles.td}>
                    {row.volumeKg ? `${row.volumeKg} ${t('common.kg')}` : '–'}
                  </Text>
                </View>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8 },
  td: { flex: 1 },
});
