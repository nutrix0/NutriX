import { ApiError } from '@nutrix/api';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage, queryClient } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Divider, ErrorState, Loading, Notice, ProgressBar, Screen, Text } from '@/components/ui';
import { CoachCard } from '@/features/coach/components/CoachCard';
import { TodayNutritionCard } from '@/features/nutrition/components/TodayNutritionCard';
import { NotificationBell } from '@/features/progress/components/NotificationBell';
import { TodayProgress, TodayStreaks } from '@/features/progress/components/TodayProgress';
import { progressKeys } from '@/features/progress/keys';
import { TargetsCard } from '@/features/targets/TargetsCard';
import { activeSession, useActiveSession } from '@/features/workouts/activeSession';
import { SyncBanner } from '@/features/workouts/components/SyncBanner';
import { WeekStrip } from '@/features/workouts/components/WeekStrip';
import { musclesText, weekdayName } from '@/features/workouts/labels';
import { useCalendar, useRebuildPlan, useTodayWorkout, weekOf } from '@/features/workouts/queries';
import { sessionStats } from '@/features/workouts/session';
import { useSyncStatus } from '@/features/workouts/sync';
import type { TodayWorkout } from '@/features/workouts/types';
import { useStartWorkout } from '@/features/workouts/useStartWorkout';
import { localDate } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { DeletionBanner } from '@/features/privacy/components/DeletionNotices';
import { AdSlot } from '@/features/billing/components/AdSlot';
import { RatingNudge } from '@/features/support/components/RatingNudge';

function greetingKey(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function TodayCard({ today, offline }: { today: TodayWorkout; offline: boolean }) {
  const { t } = useTranslation(['home', 'workouts', 'common']);
  const start = useStartWorkout();
  const active = useActiveSession();
  const day = today.day;
  const completedToday = today.sessions.some((s) => s.status === 'completed');

  if (active) {
    const stats = sessionStats(active);
    return (
      <Card tone="feature">
        <Text variant="overline" color="inverseAccent">
          {t('today.title')}
        </Text>
        <Text variant="title" color="onInverse">
          {active.title ?? t('workouts:session.emptyTitle')}
        </Text>
        <Text color="onInverseMuted">{t('today.inProgress', { done: stats.doneSets, total: stats.totalSets })}</Text>
        <ProgressBar
          onDark
          value={stats.totalSets ? stats.doneSets / stats.totalSets : 0}
          label={t('today.inProgress', { done: stats.doneSets, total: stats.totalSets })}
        />
        <Button title={t('today.resume')} variant="accent" onPress={() => router.push('/workout/session')} />
      </Card>
    );
  }

  if (!day) {
    return (
      <Card>
        <Text variant="heading">{t('today.restDay')}</Text>
        <Text color="textMuted">{t('today.restDayBody')}</Text>
        {today.nextWorkout ? (
          <Text variant="label">
            {t('today.next', { title: today.nextWorkout.title, day: weekdayName(t, today.nextWorkout.date, true) })}
          </Text>
        ) : null}
        <Button
          title={t('today.quick')}
          variant="secondary"
          accessibilityHint={t('today.quickHint')}
          onPress={() => void start(null, null)}
        />
      </Card>
    );
  }

  const names = day.items
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((i) => i.exercise?.name)
    .filter(Boolean);

  return (
    <Card tone="feature">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="overline" color="inverseAccent">
          {t('today.title')} · {t('today.week', { week: today.planWeek })}
        </Text>
        <Text variant="caption" color="onInverseMuted">
          {t('workouts:common.minutes', { count: day.estimatedMinutes })}
        </Text>
      </View>
      <Text variant="display" color="onInverse" style={{ fontSize: 34, lineHeight: 38 }}>
        {day.title}
      </Text>
      <Text color="onInverseMuted">
        {t(`workouts:focus.${day.focus}`)} · {musclesText(t, day.focusMuscles.slice(0, 4))}
      </Text>
      <View style={{ height: 1, backgroundColor: 'rgba(244,237,223,0.14)', marginVertical: 4 }} />
      <Text variant="caption" color="onInverseMuted">
        {t('workouts:common.exercises', { count: names.length })}: {names.slice(0, 5).join(', ')}
        {names.length > 5 ? '…' : ''}
      </Text>
      {today.rampIn ? <Notice tone="info">{t('today.rampIn')}</Notice> : null}
      {offline ? <Notice tone="warning">{t('today.offline')}</Notice> : null}
      {completedToday ? (
        <>
          <Notice tone="success" title={t('today.doneToday')}>
            {t('today.doneTodayBody')}
          </Notice>
          <Button title={t('today.again')} variant="onDark" onPress={() => void start(today.planId, day)} />
        </>
      ) : (
        <Button title={t('today.start')} variant="accent" onPress={() => void start(today.planId, day)} />
      )}
      <Button
        title={t('today.viewPlan')}
        variant="onDark"
        onPress={() =>
          router.push({ pathname: '/workout/day', params: { planId: today.planId, dayIndex: String(day.dayIndex) } })
        }
      />
    </Card>
  );
}

function NoPlanCard() {
  const { t } = useTranslation(['home', 'workouts']);
  const rebuild = useRebuildPlan();
  const start = useStartWorkout();
  const notReady = rebuild.error instanceof ApiError && rebuild.error.status === 503;
  return (
    <Card>
      <Text variant="heading">{t('today.noPlan')}</Text>
      <Text color="textMuted">{t('today.noPlanBody')}</Text>
      {rebuild.error ? (
        <Notice tone="danger">{notReady ? t('workouts:plan.libraryNotReady') : errorMessage(rebuild.error, t)}</Notice>
      ) : null}
      <Button title={t('today.buildPlan')} loading={rebuild.isPending} onPress={() => rebuild.mutate()} />
      <Button title={t('today.quick')} variant="secondary" onPress={() => void start(null, null)} />
    </Card>
  );
}

export default function TodayScreen() {
  const { t, i18n } = useTranslation(['home', 'workouts', 'common']);
  const { spacing } = useTheme();
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : null;
  const name = state.status === 'signedIn' ? state.user.displayName : null;
  const sync = useSyncStatus();
  const today = useTodayWorkout();
  const date = localDate();
  const week = useMemo(() => weekOf(date), [date]);
  const calendar = useCalendar(week.from, week.to);
  const start = useStartWorkout();

  useEffect(() => {
    if (userId) void activeSession.load(userId);
  }, [userId]);

  const greeting = t(`greeting.${greetingKey(new Date().getHours())}`);
  const dateLine = new Date().toLocaleDateString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const refreshing = today.isRefetching || calendar.isRefetching;
  const onRefresh = () => {
    void today.refetch();
    void calendar.refetch();
    void sync.syncNow();
    void queryClient.invalidateQueries({ queryKey: progressKeys.dashboard });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View style={{ gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
          <View style={{ flex: 1, gap: spacing.sm }}>
            <Text variant="overline" color="accent">
              {dateLine}
            </Text>
            <Text variant="display">{name ? t('greeting.named', { greeting, name }) : greeting}</Text>
          </View>
          <NotificationBell />
        </View>
        <Divider accent />
        <TodayStreaks />
      </View>
      <DeletionBanner />
      <SyncBanner showFailures={false} />
      {today.isPending ? (
        <Loading />
      ) : today.isError ? (
        <Card>
          <ErrorState error={today.error} onRetry={() => void today.refetch()} />
          <Text color="textMuted" align="center">
            {t('workouts:session.loadFailed')}
          </Text>
          <Button title={t('today.quick')} variant="secondary" onPress={() => void start(null, null)} />
        </Card>
      ) : today.data.noPlan || !today.data.today ? (
        <NoPlanCard />
      ) : (
        <TodayCard today={today.data.today} offline={today.data.offline} />
      )}
      <TargetsCard />
      <TodayNutritionCard />
      <TodayProgress />
      <RatingNudge />
      <AdSlot screen="today" />
      <CoachCard />
      {calendar.data ? (
        <View style={{ gap: spacing.md }}>
          <Text variant="heading">{t('week.title')}</Text>
          <WeekStrip calendar={calendar.data} today={date} />
        </View>
      ) : null}
    </Screen>
  );
}
