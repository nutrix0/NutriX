import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import type { Streaks } from '../types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Brass pills for the active streaks; nothing when there are none (unless `showEmpty`). */
export function StreakPills({
  streaks,
  showEmpty,
  onDark,
}: {
  streaks: Streaks;
  showEmpty?: boolean;
  onDark?: boolean;
}) {
  const { t } = useTranslation('progress');
  const { colors, radius } = useTheme();
  const all: { key: string; icon: IconName; count: number }[] = [
    { key: 'workout', icon: 'flame', count: streaks.workout.current },
    { key: 'logging', icon: 'create', count: streaks.logging.current },
  ];
  if (streaks.water) all.push({ key: 'water', icon: 'water', count: streaks.water.current });
  const items = all.filter((i) => i.count > 0);

  if (!items.length) {
    return showEmpty ? (
      <Text variant="caption" color={onDark ? 'onInverseMuted' : 'textMuted'}>
        {t('streaks.none')}
      </Text>
    ) : null;
  }
  return (
    <View style={styles.row}>
      {items.map((i) => (
        <View
          key={i.key}
          accessible
          accessibilityLabel={t(`streaks.${i.key}`, { count: i.count })}
          style={[
            styles.pill,
            {
              borderRadius: radius.pill,
              backgroundColor: onDark ? 'rgba(255,255,255,0.08)' : colors.accentSoft,
              borderColor: onDark ? 'rgba(255,255,255,0.14)' : 'transparent',
            },
          ]}
        >
          <Ionicons name={i.icon} size={14} color={onDark ? colors.inverseAccent : colors.accent} />
          <Text variant="caption" color={onDark ? 'onInverse' : 'accent'} style={styles.text}>
            {t(`streaks.${i.key}`, { count: i.count })}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { fontWeight: '600' },
});
