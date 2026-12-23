import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chips, ErrorState, Loading, Screen, Text } from '@/components/ui';
import { monthLabel, rangeLabel } from '@/features/progress/format';
import { useBadges, useProgressSummary } from '@/features/progress/queries';
import { StreakPills } from '@/features/progress/components/StreakPills';
import {
  ActivityCard,
  BadgesCard,
  FoodCard,
  InsightsCard,
  LogShortcuts,
  RecoveryCard,
  WaterCard,
  WeightCard,
  WorkoutsCard,
} from '@/features/progress/components/SummaryCards';
import { SyncNotice } from '@/features/progress/components/SyncNotice';
import type { SummaryRange } from '@/features/progress/types';
import { addDays, localDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { TOUCH_TARGET } from '@/theme/tokens';
import { AdSlot } from '@/features/billing/components/AdSlot';

/** Progress: one week or month at a time — weight trend, food, water, workouts, recovery, activity, badges. */
export default function ProgressScreen() {
  const { t, i18n } = useTranslation('progress');
  const { colors, spacing } = useTheme();
  const lang = i18n.language;
  const today = localDate();
  const [range, setRange] = useState<SummaryRange>('week');
  const [anchor, setAnchor] = useState(today);
  const summary = useProgressSummary(range, anchor);
  const badges = useBadges();
  const s = summary.data;
  const current = !!s && s.to >= today;

  const title = s
    ? current
      ? range === 'week'
        ? t('range.thisWeek')
        : t('range.thisMonth')
      : range === 'week'
        ? rangeLabel(s.from, s.to, lang)
        : monthLabel(s.from, lang)
    : '';
  const subtitle = s
    ? range === 'week'
      ? current
        ? `${rangeLabel(s.from, s.to, lang)} · ${t('range.daysSoFar', { count: s.elapsedDays })}`
        : null
      : current
        ? `${monthLabel(s.from, lang)} · ${t('range.daysSoFar', { count: s.elapsedDays })}`
        : null
    : null;

  const nav = (dir: -1 | 1) => {
    if (!s) return;
    setAnchor(dir < 0 ? addDays(s.from, -1) : addDays(s.to, 1));
  };

  return (
    <Screen
      refreshing={summary.isRefetching || badges.isRefetching}
      onRefresh={() => {
        void summary.refetch();
        void badges.refetch();
      }}
    >
      <View style={{ gap: spacing.sm }}>
        <Text variant="overline" color="accent">
          {t('overline')}
        </Text>
        <Chips
          options={[
            { value: 'week', label: t('range.week') },
            { value: 'month', label: t('range.month') },
          ]}
          value={range}
          onChange={(v) => {
            setRange(v);
            setAnchor(today);
          }}
        />
        <View style={styles.nav}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('range.previous')}
            onPress={() => nav(-1)}
            style={[styles.navButton, { borderColor: colors.border }]}
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </Pressable>
          <View style={styles.navTitle}>
            <Text variant="heading" align="center" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text variant="caption" color="textMuted" align="center">
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('range.next')}
            accessibilityState={{ disabled: current }}
            disabled={current}
            onPress={() => nav(1)}
            style={[styles.navButton, { borderColor: colors.border, opacity: current ? 0.35 : 1 }]}
          >
            <Ionicons name="chevron-forward" size={20} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <LogShortcuts />
      <SyncNotice kind="body" />

      {summary.isPending ? (
        <Loading />
      ) : summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : s ? (
        <>
          <StreakPills streaks={s.streaks} showEmpty />
          <InsightsCard summary={s} />
          <WeightCard summary={s} />
          <FoodCard summary={s} />
          <WaterCard summary={s} />
          <AdSlot screen="progress" />
          <WorkoutsCard summary={s} />
          <RecoveryCard summary={s} />
          <ActivityCard summary={s} />
          <BadgesCard badges={badges.data} summary={s} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navButton: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: { flex: 1, gap: 2 },
});
