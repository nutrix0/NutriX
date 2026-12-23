import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { weekdayName } from '../labels';
import type { Schemas } from '@nutrix/api';

type Calendar = Schemas['WorkoutCalendar'];

/** Mon–Sun: planned days, completed workouts and today. */
export function WeekStrip({ calendar, today }: { calendar: Calendar; today: string }) {
  const { t } = useTranslation(['home', 'common']);
  const { colors, radius } = useTheme();
  return (
    <View style={styles.row}>
      {calendar.days.map((d) => {
        const done = d.sessions.some((s) => s.status === 'completed');
        const planned = !!d.scheduled;
        const isToday = d.date === today;
        const state = [
          done ? t('week.done') : planned ? t('week.planned') : t('week.rest'),
          isToday ? t('week.today') : null,
        ]
          .filter(Boolean)
          .join(', ');
        return (
          <View
            key={d.date}
            accessible
            accessibilityLabel={t('week.a11yDay', { day: weekdayName(t, d.date, true), state })}
            style={[
              styles.day,
              {
                borderRadius: radius.md,
                backgroundColor: done ? colors.primary : planned ? colors.primarySoft : colors.surfaceAlt,
                borderColor: isToday ? colors.accent : 'transparent',
              },
            ]}
          >
            <Text variant="caption" style={{ color: done ? colors.onPrimary : colors.textMuted }}>
              {weekdayName(t, d.date)}
            </Text>
            {done ? (
              <Ionicons name="checkmark" size={18} color={colors.onPrimary} />
            ) : (
              <Text variant="label" style={{ color: planned ? colors.primary : colors.textMuted }}>
                {Number(d.date.slice(8))}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    gap: 2,
    borderWidth: 2,
    minHeight: 56,
    justifyContent: 'center',
  },
});
