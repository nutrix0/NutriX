import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, Card, EmptyState, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { useCurrentTargets, useTargetsHistory, type CurrentTargets } from '@/features/targets/api';
import { adjustmentKind, formatInt, formatKg, goalDuration, mlToLitres, signed } from '@/features/targets/format';
import { TargetsSummary } from '@/features/targets/TargetsSummary';
import { WhatIf } from '@/features/targets/WhatIf';

export default function TargetsScreen() {
  const { t } = useTranslation(['targets', 'common']);
  const q = useCurrentTargets();
  return (
    <>
      <Stack.Screen options={{ title: t('targets:title') }} />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <Screen>
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </Screen>
      ) : !q.data ? (
        <Screen>
          <EmptyState title={t('targets:none')} />
        </Screen>
      ) : (
        <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
          <TargetsDetail targets={q.data} />
        </Screen>
      )}
    </>
  );
}

function TargetsDetail({ targets }: { targets: CurrentTargets }) {
  const { t, i18n } = useTranslation(['targets', 'common']);
  const lang = i18n.language;
  const router = useRouter();
  const { energy, indicators, training, macros } = targets;
  const kind = adjustmentKind(energy.adjustment);
  const showNumbers = targets.display.showCalorieNumbers;

  return (
    <>
      {!targets.safety.healthQuestionnaireAnswered ? (
        <Notice tone="info" title={t('targets:healthPrompt.title')}>
          <Text variant="caption">{t('targets:healthPrompt.body')}</Text>
          <Button
            size="sm"
            variant="secondary"
            title={t('targets:healthPrompt.action')}
            onPress={() => router.push('/health')}
          />
        </Notice>
      ) : targets.safety.requiresClearance ? (
        <Notice tone="warning">{t('targets:clearanceNote')}</Notice>
      ) : null}

      <Card>
        <Text variant="heading">{t('targets:daily')}</Text>
        <TargetsSummary targets={targets} />
      </Card>

      <Card>
        <Text variant="heading">{t('targets:explain.title')}</Text>
        {showNumbers ? (
          <>
            <Text variant="caption">{t('targets:explain.bmr', { value: formatInt(energy.bmr, lang) })}</Text>
            <Text variant="caption">
              {t('targets:explain.tdee', {
                value: formatInt(energy.tdee, lang),
                min: formatInt(energy.maintenanceRange.min, lang),
                max: formatInt(energy.maintenanceRange.max, lang),
              })}
            </Text>
            <Text variant="caption">
              {t(`targets:explain.${kind}`, { value: formatInt(Math.abs(energy.adjustment), lang) })}
            </Text>
            <Text variant="caption">{t('targets:explain.floor', { value: formatInt(energy.floor, lang) })}</Text>
          </>
        ) : (
          <Text variant="caption">{t(`targets:explain.${kind}NoNumbers`)}</Text>
        )}
        {energy.weeklyWeightChangeKg !== 0 ? (
          <Text variant="caption">
            {t('targets:explain.weekly', { value: signed(energy.weeklyWeightChangeKg, 2, lang) })}
          </Text>
        ) : null}
        <Text variant="caption">{t('targets:explain.protein', { perKg: formatKg(macros.proteinGPerKg, lang) })}</Text>
        <Text variant="caption">{t('targets:explain.water', { value: mlToLitres(targets.waterMl, lang) })}</Text>
        <Text variant="caption">
          {t('targets:explain.sets', { min: training.hardSetsPerMuscle.min, max: training.hardSetsPerMuscle.max })}
        </Text>
        <Text variant="caption">
          {t('targets:explain.rampIn', {
            min: training.rampInHardSetsPerMuscle.min,
            max: training.rampInHardSetsPerMuscle.max,
          })}
        </Text>
      </Card>

      {targets.goalEstimate ? (
        <Card tone="primary">
          <Text variant="heading">{t('targets:goal.title')}</Text>
          <Text>
            {(() => {
              const d = goalDuration(targets.goalEstimate.weeks);
              return t(`targets:goal.${d.unit}`, {
                count: d.count,
                weight: formatKg(targets.goalEstimate.targetWeightKg, lang),
              });
            })()}
          </Text>
          <Text variant="caption" color="textMuted">
            {t('targets:goal.note')}
          </Text>
        </Card>
      ) : null}

      <Card>
        <Text variant="heading">{t('targets:indicators.title')}</Text>
        <Text>
          {t('targets:indicators.bmi', { value: formatKg(indicators.bmi, lang) })} ·{' '}
          {t(`targets:indicators.category.${indicators.bmiCategory}`)}
        </Text>
        <Text variant="caption">
          {t('targets:indicators.healthyWeight', {
            min: formatKg(indicators.healthyWeightKg.min, lang),
            max: formatKg(indicators.healthyWeightKg.max, lang),
          })}
        </Text>
        {indicators.waistCm !== null && indicators.waistRisk ? (
          <Text variant="caption">
            {t(`targets:indicators.waist.${indicators.waistRisk}`, { value: formatInt(indicators.waistCm, lang) })}
          </Text>
        ) : null}
        <Text variant="caption" color="textMuted">
          {t('targets:indicators.note')}
        </Text>
      </Card>

      {targets.notes.length > 0 ? (
        <Card>
          <Text variant="heading">{t('targets:notesTitle')}</Text>
          {targets.notes.map((n) => (
            <Text key={n.code} variant="caption">
              • {n.message}
            </Text>
          ))}
        </Card>
      ) : null}

      <Card>
        <Text variant="heading">{t('targets:edit.title')}</Text>
        <Text variant="caption" color="textMuted">
          {t('targets:edit.description')}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['body', 'goal', 'activity', 'workout'] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant="secondary"
              title={t(`targets:edit.${s}`)}
              onPress={() => router.push(`/edit-profile/${s}`)}
            />
          ))}
        </View>
      </Card>

      <WhatIf inputs={targets.inputs} />

      <History showNumbers={showNumbers} />

      <Text variant="caption" color="textMuted">
        {t('targets:version', { version: targets.engineVersion })} · {t('common:disclaimer')}
      </Text>
    </>
  );
}

function History({ showNumbers }: { showNumbers: boolean }) {
  const { t, i18n } = useTranslation(['targets', 'common']);
  const lang = i18n.language;
  const h = useTargetsHistory();
  const items = h.data?.pages.flatMap((p) => p.items) ?? [];
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  return (
    <Card>
      <Text variant="heading">{t('targets:history.title')}</Text>
      {h.isPending ? (
        <Text variant="caption" color="textMuted">
          {t('common:states.loading')}
        </Text>
      ) : h.isError ? (
        <Button size="sm" variant="secondary" title={t('common:actions.retry')} onPress={() => void h.refetch()} />
      ) : items.length === 0 ? (
        <Text variant="caption" color="textMuted">
          {t('common:states.empty')}
        </Text>
      ) : (
        items.map((r) => (
          <View key={r.id} style={{ paddingVertical: 6, gap: 2 }}>
            <Text variant="label">
              {date(r.effectiveFrom)} · {t(`targets:history.reason.${r.reason}`)}
            </Text>
            <Text variant="caption" color="textMuted">
              {showNumbers ? `${formatInt(r.energy.calories, lang)} ${t('common:units.kcal')} · ` : ''}
              {t('targets:protein')} {formatInt(r.macros.proteinG, lang)} {t('common:units.g')} · {t('targets:water')}{' '}
              {mlToLitres(r.waterMl, lang)} {t('targets:litres')}
            </Text>
          </View>
        ))
      )}
      {h.hasNextPage ? (
        <Button
          size="sm"
          variant="ghost"
          title={t('targets:history.more')}
          loading={h.isFetchingNextPage}
          onPress={() => void h.fetchNextPage()}
        />
      ) : null}
    </Card>
  );
}
