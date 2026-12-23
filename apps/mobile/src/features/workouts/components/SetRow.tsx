import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { MOTION_MS } from '@/components/ui/motion';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { activeSession } from '../activeSession';
import { tap } from '../haptics';
import { isLoggable, type ActiveExercise, type ActiveSet } from '../session';
import { NumberField } from './NumberField';

const RPE_CHOICES = [6, 7, 8, 9, 10];
const nowIso = () => new Date().toISOString();

/** Weight step: 2.5 kg plates for most kit, 1 kg for light dumbbells/kettlebells under 10 kg. */
function weightStep(set: ActiveSet): number {
  return set.weightKg !== null && set.weightKg < 10 ? 1 : 2.5;
}

export function SetRow({ exercise, set, index }: { exercise: ActiveExercise; set: ActiveSet; index: number }) {
  const { t } = useTranslation('workouts');
  const { colors, radius } = useTheme();
  const n = index + 1;
  const update = (patch: Partial<ActiveSet>) =>
    activeSession.dispatch({ type: 'update_set', key: exercise.key, index, patch, at: nowIso() });
  const tracking = exercise.trackingType;

  if (set.done) {
    const summary =
      tracking === 'weight_reps'
        ? `${set.weightKg ?? 0} ${t('common.kg')} × ${set.reps ?? 0}`
        : tracking === 'reps'
          ? `${set.reps ?? 0} ${t('session.reps').toLowerCase()}`
          : tracking === 'time'
            ? `${set.durationSec ?? 0} s`
            : `${set.distanceM ?? 0} m · ${set.durationSec ?? 0} s`;
    return (
      <Animated.View
        entering={FadeIn.duration(MOTION_MS)}
        style={[styles.doneBox, { backgroundColor: colors.primarySoft, borderRadius: radius.md }]}
      >
        <View style={styles.doneRow}>
          {/* The check pops in once when the set is marked done (skipped with reduce motion). */}
          <Animated.View entering={ZoomIn.springify().damping(14)}>
            <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
          </Animated.View>
          <Text variant="label" style={{ flex: 1 }}>
            {t('session.set', { n })}: {summary}
          </Text>
          <Button
            title={t('session.undo')}
            size="sm"
            variant="ghost"
            accessibilityLabel={t('session.undoA11y', { n })}
            onPress={() => activeSession.dispatch({ type: 'uncomplete_set', key: exercise.key, index, at: nowIso() })}
          />
        </View>
        <View style={styles.rpeRow} accessibilityRole="radiogroup" accessibilityLabel={t('session.rpe')}>
          <Text variant="caption" color="textMuted">
            {t('session.rpe')}
          </Text>
          {RPE_CHOICES.map((r) => {
            const on = set.rpe === r;
            return (
              <Pressable
                hitSlop={{ top: 4, bottom: 4, left: 3, right: 3 }}
                key={r}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${t('session.rpe')} ${r}`}
                onPress={() => update({ rpe: on ? null : r })}
                style={[
                  styles.rpe,
                  {
                    borderRadius: radius.pill,
                    borderColor: on ? colors.primary : colors.border,
                    backgroundColor: on ? colors.primary : colors.surface,
                  },
                ]}
              >
                <Text variant="label" style={{ color: on ? colors.onPrimary : colors.text }}>
                  {r}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    );
  }

  const canLog = isLoggable(set, tracking);
  return (
    <View style={[styles.box, { borderColor: colors.border, borderRadius: radius.md }]}>
      <View style={styles.header}>
        <Text variant="label">{t('session.set', { n })}</Text>
        {exercise.sets.length > 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('session.removeSetA11y', { n })}
            hitSlop={12}
            onPress={() => activeSession.dispatch({ type: 'remove_set', key: exercise.key, index, at: nowIso() })}
          >
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.fields}>
        {tracking === 'weight_reps' ? (
          <NumberField
            label={`${t('session.weight')} (${t('common.kg')})`}
            value={set.weightKg}
            step={weightStep(set)}
            max={500}
            decimals
            onChange={(v) => update({ weightKg: v })}
          />
        ) : null}
        {tracking === 'weight_reps' || tracking === 'reps' ? (
          <NumberField
            label={t('session.reps')}
            value={set.reps}
            step={1}
            max={500}
            onChange={(v) => update({ reps: v })}
          />
        ) : null}
        {tracking === 'distance_time' ? (
          <NumberField
            label={t('session.distance')}
            value={set.distanceM}
            step={100}
            max={100_000}
            onChange={(v) => update({ distanceM: v })}
          />
        ) : null}
        {tracking === 'time' || tracking === 'distance_time' ? (
          <NumberField
            label={t('session.duration')}
            value={set.durationSec}
            step={tracking === 'time' ? 5 : 60}
            max={14_400}
            onChange={(v) => update({ durationSec: v })}
          />
        ) : null}
      </View>
      <Button
        title={t('session.markDone')}
        accessibilityLabel={t('session.markDoneA11y', { n })}
        disabled={!canLog}
        icon={<Ionicons name="checkmark" size={20} color={colors.onPrimary} />}
        onPress={() => {
          tap('success', t('session.setDoneAnnounce', { n }));
          activeSession.dispatch({ type: 'complete_set', key: exercise.key, index, at: nowIso(), nowMs: Date.now() });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, padding: 12, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fields: { flexDirection: 'row', gap: 8 },
  doneBox: { padding: 10, gap: 6 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rpeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  rpe: { borderWidth: 1.5, minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
});
