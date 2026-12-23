import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, EmptyState, Loading, Notice, ProgressBar, Screen, Text, TextField } from '@/components/ui';
import { activeSession, useActiveSession } from '@/features/workouts/activeSession';
import { NumberField } from '@/features/workouts/components/NumberField';
import { RestBanner } from '@/features/workouts/components/RestBanner';
import { SetRow } from '@/features/workouts/components/SetRow';
import { confirm } from '@/features/workouts/confirm';
import { storedSuggestionText } from '@/features/workouts/labels';
import { sessionStats, summarizeSets, type ActiveExercise } from '@/features/workouts/session';
import { useStartWorkout } from '@/features/workouts/useStartWorkout';
import { ulid } from '@/lib/ulid';
import { formatDuration } from '@/lib/dates';
import { useTheme } from '@/theme/ThemeProvider';
import { ratingStore } from '@/features/support/rating';

const nowIso = () => new Date().toISOString();

function useElapsed(startedAt: string | undefined): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return elapsedSeconds(startedAt, now);
}

function elapsedSeconds(startedAt: string | undefined, now = Date.now()): number {
  return startedAt ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000)) : 0;
}

/**
 * The once-a-second clock lives in its own component, so the tick re-renders this label only and not every
 * exercise and set row of the workout (matters on low-end phones during a long session).
 */
function ElapsedLabel({ startedAt }: { startedAt: string | undefined }) {
  const { t } = useTranslation('workouts');
  const elapsed = useElapsed(startedAt);
  return (
    <Text variant="caption" color="textMuted">
      {t('session.elapsed', { time: formatDuration(elapsed) })}
    </Text>
  );
}

function ExercisePanel({ exercise, planId }: { exercise: ActiveExercise; planId: string | null }) {
  const { t } = useTranslation(['workouts', 'common']);
  const target = exercise.repRange
    ? t('common.reps', { min: exercise.repRange[0], max: exercise.repRange[1] })
    : exercise.durationSecRange
      ? t('common.seconds', { min: exercise.durationSecRange[0], max: exercise.durationSecRange[1] })
      : null;
  const suggestion = storedSuggestionText(t, exercise.suggestion);

  const swap = () => {
    if (exercise.itemId && planId) {
      router.push({ pathname: '/workout/swap', params: { planId, itemId: exercise.itemId, sessionKey: exercise.key } });
    } else {
      router.push({ pathname: '/workout/add-exercise', params: { replaceKey: exercise.key } });
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 4 }}>
        <Text variant="title">{exercise.name || t('common.unknownExercise')}</Text>
        {target ? (
          <Text color="textMuted">
            {t('session.target')}: {t('common.sets', { count: exercise.sets.length })} · {target}
            {exercise.targetRpe ? ` · ${t('common.rpe', { rpe: exercise.targetRpe })}` : ''}
          </Text>
        ) : null}
        {exercise.lastSets.length ? (
          <Text variant="caption" color="textMuted">
            {t('session.last', { sets: summarizeSets(exercise.lastSets) })}
          </Text>
        ) : null}
        {suggestion ? (
          <Text variant="caption" color="primary">
            {suggestion}
          </Text>
        ) : null}
        {exercise.planNotes ? <Text variant="caption">{exercise.planNotes}</Text> : null}
      </View>
      <View style={styles.actions}>
        {exercise.slug ? (
          <Button
            title={t('session.details')}
            size="sm"
            variant="secondary"
            onPress={() =>
              router.push({ pathname: '/workout/exercise/[idOrSlug]', params: { idOrSlug: exercise.slug as string } })
            }
          />
        ) : null}
        <Button title={t('session.swap')} size="sm" variant="secondary" onPress={swap} />
        <Button
          title={exercise.skipped ? t('session.unskip') : t('session.skip')}
          size="sm"
          variant="secondary"
          onPress={() =>
            activeSession.dispatch({
              type: 'skip_exercise',
              key: exercise.key,
              skipped: !exercise.skipped,
              at: nowIso(),
            })
          }
        />
        {!exercise.itemId ? (
          <Button
            title={t('session.remove')}
            size="sm"
            variant="ghost"
            onPress={() => activeSession.dispatch({ type: 'remove_exercise', key: exercise.key, at: nowIso() })}
          />
        ) : null}
      </View>
      {exercise.skipped ? (
        <Notice tone="info">{t('session.skipped')}</Notice>
      ) : (
        <View style={{ gap: 8 }}>
          {/* Sets done before the screen opened don't replay their check animation. */}
          <LayoutAnimationConfig skipEntering>
            {exercise.sets.map((s, i) => (
              <SetRow key={s.clientSetId} exercise={exercise} set={s} index={i} />
            ))}
          </LayoutAnimationConfig>
          <Button
            title={t('session.addSet')}
            variant="secondary"
            onPress={() =>
              activeSession.dispatch({ type: 'add_set', key: exercise.key, clientSetId: ulid(), at: nowIso() })
            }
          />
        </View>
      )}
      <TextField
        label={t('session.notes')}
        value={exercise.notes}
        maxLength={300}
        onChangeText={(notes) =>
          activeSession.dispatch({ type: 'set_exercise_notes', key: exercise.key, notes, at: nowIso() })
        }
      />
    </View>
  );
}

export default function SessionScreen() {
  const { t } = useTranslation(['workouts', 'common']);
  const { colors, radius } = useTheme();
  const { state } = useAuth();
  const userId = state.status === 'signedIn' ? state.user.id : null;
  const session = useActiveSession();
  const [loaded, setLoaded] = useState(activeSession.isLoaded());
  const [finishing, setFinishing] = useState(false);
  const [saving, setSaving] = useState(false);
  const start = useStartWorkout();

  useEffect(() => {
    if (userId) void activeSession.load(userId).then(() => setLoaded(true));
  }, [userId]);

  if (!loaded) return <Loading />;
  if (!session) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('session.title') }} />
        <EmptyState
          title={t('session.emptyTitle')}
          body={t('session.noExercises')}
          action={<Button title={t('session.emptyTitle')} onPress={() => void start(null, null)} />}
        />
      </Screen>
    );
  }

  const stats = sessionStats(session);
  const title = session.title ?? t('session.emptyTitle');
  const current = session.exercises[session.currentIndex];
  const total = session.exercises.length;

  const discard = async () => {
    const ok = await confirm({
      title: t('session.discardTitle'),
      body: t('session.discardBody'),
      confirmLabel: t('session.discard'),
      cancelLabel: t('session.keep'),
      destructive: true,
    });
    if (!ok) return;
    activeSession.discard();
    router.back();
  };

  const save = async () => {
    if (!userId || !stats.doneSets) return;
    setSaving(true);
    const minutes = Math.round(elapsedSeconds(session.startedAt) / 60);
    const clientId = await activeSession.finish(userId, title);
    // A finished workout is a good moment to (rarely) ask for a rating, later, on Today.
    if (clientId) void ratingStore.goodMoment(userId, 'workout_completed');
    setSaving(false);
    router.replace({
      pathname: '/workout/summary',
      params: {
        clientId: clientId ?? '',
        sets: String(stats.doneSets),
        volume: String(stats.volumeKg),
        minutes: String(minutes),
        title,
      },
    });
  };

  if (finishing) {
    return (
      <Screen
        footer={
          <>
            <Button title={t('session.save')} loading={saving} disabled={!stats.doneSets} onPress={() => void save()} />
            <Button title={t('session.keep')} variant="secondary" onPress={() => setFinishing(false)} />
          </>
        }
      >
        <Stack.Screen options={{ title: t('session.finishTitle') }} />
        <Text variant="title">{t('session.finishTitle')}</Text>
        <Text color="textMuted">{t('session.finishBody', { done: stats.doneSets, total: stats.totalSets })}</Text>
        {!stats.doneSets ? (
          <Notice tone="warning">{t('session.nothingLogged')}</Notice>
        ) : (
          <>
            <NumberField
              label={t('session.effort')}
              value={session.perceivedEffort}
              step={1}
              min={1}
              max={10}
              onChange={(v) => activeSession.dispatch({ type: 'set_effort', value: v, at: nowIso() })}
            />
            <TextField
              label={t('session.sessionNotes')}
              value={session.notes}
              multiline
              maxLength={1000}
              onChangeText={(notes) => activeSession.dispatch({ type: 'set_notes', notes, at: nowIso() })}
            />
          </>
        )}
        <Button title={t('session.discard')} variant="danger" onPress={() => void discard()} />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.footerRow}>
          <Button
            title={t('session.addExercise')}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push('/workout/add-exercise')}
          />
          <Button title={t('session.finish')} style={{ flex: 1 }} onPress={() => setFinishing(true)} />
        </View>
      }
    >
      <Stack.Screen options={{ title }} />
      <View style={{ gap: 6 }}>
        <View style={styles.headerRow}>
          <ElapsedLabel startedAt={session.startedAt} />
          <Text variant="caption" color="textMuted">
            {t('session.finishBody', { done: stats.doneSets, total: stats.totalSets })}
          </Text>
        </View>
        <ProgressBar
          value={stats.totalSets ? stats.doneSets / stats.totalSets : 0}
          label={t('session.finishBody', { done: stats.doneSets, total: stats.totalSets })}
        />
      </View>

      {session.rest ? <RestBanner rest={session.rest} /> : null}

      {total ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {session.exercises.map((e, i) => {
            const on = i === session.currentIndex;
            const doneAll = e.sets.length > 0 && e.sets.every((s) => s.done);
            return (
              <Pressable
                key={e.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${i + 1}. ${e.name}${doneAll ? ' ✓' : ''}${e.skipped ? `, ${t('session.skipped')}` : ''}`}
                onPress={() => activeSession.dispatch({ type: 'go_to', index: i })}
                style={[
                  styles.chip,
                  {
                    borderRadius: radius.pill,
                    borderColor: on ? colors.primary : colors.border,
                    backgroundColor: doneAll ? colors.primarySoft : on ? colors.surface : colors.surfaceAlt,
                    opacity: e.skipped ? 0.5 : 1,
                  },
                ]}
              >
                <Text variant="label" color={on ? 'primary' : 'text'} numberOfLines={1}>
                  {i + 1}. {e.name}
                  {doneAll ? ' ✓' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {current ? (
        <Card>
          <Text variant="caption" color="textMuted">
            {t('session.exerciseOf', { current: session.currentIndex + 1, total })}
          </Text>
          <ExercisePanel exercise={current} planId={session.planId} />
          <View style={styles.footerRow}>
            <Button
              title={t('session.previous')}
              variant="secondary"
              style={{ flex: 1 }}
              disabled={session.currentIndex === 0}
              onPress={() => activeSession.dispatch({ type: 'go_to', index: session.currentIndex - 1 })}
            />
            <Button
              title={t('session.next')}
              variant="secondary"
              style={{ flex: 1 }}
              disabled={session.currentIndex >= total - 1}
              onPress={() => activeSession.dispatch({ type: 'go_to', index: session.currentIndex + 1 })}
            />
          </View>
        </Card>
      ) : (
        <EmptyState
          title={title}
          body={t('session.noExercises')}
          action={<Button title={t('session.addExercise')} onPress={() => router.push('/workout/add-exercise')} />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  footerRow: { flexDirection: 'row', gap: 8 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  chip: { borderWidth: 1.5, paddingHorizontal: 14, minHeight: 48, justifyContent: 'center', maxWidth: 220 },
});
