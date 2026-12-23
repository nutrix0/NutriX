import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Card, EmptyState, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { ItemResultRow } from '@/features/nutrition/components/ItemResultRow';
import { formatGrams, formatNumber } from '@/features/nutrition/format';
import { portionText, slotName } from '@/features/nutrition/labels';
import { PlanChangedError, useAlternatives, useCurrentMealPlan, useSwapItem } from '@/features/nutrition/queries';
import { MEAL_SLOTS, type MealSlot } from '@/features/nutrition/types';
import { tap } from '@/features/workouts/haptics';

const isSlot = (s: string | undefined): s is MealSlot => !!s && (MEAL_SLOTS as readonly string[]).includes(s);

/** "+4% kcal · −2 g protein" compared with the planned dish. */
function deltaText(kcalPct: number | null, proteinG: number, lang: string, proteinWord: string): string {
  const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±');
  const parts: string[] = [];
  if (kcalPct !== null) parts.push(`${sign(kcalPct)}${formatNumber(Math.abs(Math.round(kcalPct)), lang)}% kcal`);
  parts.push(`${sign(proteinG)}${formatGrams(Math.abs(proteinG), lang)} g ${proteinWord}`);
  return parts.join(' · ');
}

/** Swap one planned dish for a similar one (energy within ±10 %, similar protein), chosen by the server. */
export default function SwapScreen() {
  const { t, i18n } = useTranslation(['nutrition', 'common']);
  const lang = i18n.language;
  const params = useLocalSearchParams<{ date: string; slot: string; index: string }>();
  const planQ = useCurrentMealPlan();
  const plan = planQ.data?.plan ?? null;
  const slot = isSlot(params.slot) ? params.slot : null;
  const index = Number(params.index);
  const ref =
    plan && slot && params.date && Number.isInteger(index) ? { planId: plan.id, date: params.date, slot, index } : null;
  const alts = useAlternatives(ref);
  const swap = useSwapItem();
  const [changedElsewhere, setChangedElsewhere] = useState(false);

  const original = plan?.days
    .find((d) => d.localDate === params.date)
    ?.meals.find((m) => m.slot === slot)
    ?.items.find((it) => it.index === index);

  const title = slot ? t('swap.title', { slot: slotName(t, slot) }) : t('swap.titlePlain');
  if (!ref || planQ.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ title }} />
        {planQ.isError ? <ErrorState error={planQ.error} onRetry={() => void planQ.refetch()} /> : <Loading />}
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title }} />
      {original ? (
        <Card tone="soft">
          <Text variant="caption" color="textMuted">
            {t('swap.current')}
          </Text>
          <Text variant="heading">{original.name ?? t('entry.unknown')}</Text>
          <Text color="textMuted">
            {[
              portionText(original.quantity, original.servingLabel, lang),
              original.nutrients.kcal !== null
                ? `${formatNumber(Math.round(original.nutrients.kcal), lang)} kcal`
                : null,
              t('entry.protein', { g: formatGrams(original.nutrients.proteinG, lang) }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Card>
      ) : null}
      {changedElsewhere ? <Notice tone="warning">{t('swap.changed')}</Notice> : null}
      {swap.error && !(swap.error instanceof PlanChangedError) ? (
        <Notice tone="danger">{errorMessage(swap.error, t)}</Notice>
      ) : null}
      {planQ.data?.offline ? <Notice tone="warning">{t('swap.offline')}</Notice> : null}
      <Text variant="caption" color="textMuted">
        {t('swap.explain')}
      </Text>
      {alts.isPending ? (
        <Loading />
      ) : alts.isError ? (
        <ErrorState error={alts.error} onRetry={() => void alts.refetch()} />
      ) : alts.data.alternatives.length === 0 ? (
        <EmptyState title={t('swap.none')} body={t('swap.noneBody')} />
      ) : (
        alts.data.alternatives.map((a) => (
          <View key={a.itemId} style={{ gap: 4 }}>
            <ItemResultRow
              item={{
                ...a.item,
                serving: {
                  ...a.item.serving,
                  label: portionText(a.quantity, a.item.serving.label, lang) || a.item.serving.label,
                },
                perServing: a.nutrients,
              }}
              onPress={() => {
                if (swap.isPending) return;
                setChangedElsewhere(false);
                swap.mutate(
                  { ...ref, etag: plan!.etag, itemId: a.itemId },
                  {
                    onSuccess: () => {
                      tap('success');
                      router.back();
                    },
                    onError: (err) => {
                      if (err instanceof PlanChangedError) setChangedElsewhere(true);
                    },
                  },
                );
              }}
            />
            <Text variant="caption" color="textMuted" style={{ paddingHorizontal: 4 }}>
              {deltaText(a.kcalDeltaPct, a.proteinDeltaG, lang, t('macros.protein').toLowerCase())}
            </Text>
          </View>
        ))
      )}
      {swap.isPending ? <Loading label={t('swap.applying')} /> : null}
    </Screen>
  );
}
