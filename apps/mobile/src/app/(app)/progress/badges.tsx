import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Card, ErrorState, Loading, ProgressBar, Screen, SectionHeader, Text } from '@/components/ui';
import { badgeIcon, dayLabel, formatNum } from '@/features/progress/format';
import { useBadges, useStreaks } from '@/features/progress/queries';
import type { Badge } from '@/features/progress/types';
import { useTheme } from '@/theme/ThemeProvider';
import { localDate } from '@/lib/dates';

/** All badges by category, earned or with progress towards them, plus current and best streaks. */
export default function BadgesScreen() {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const { colors, radius } = useTheme();
  const badges = useBadges();
  const streaks = useStreaks();

  const groups = new Map<string, Badge[]>();
  for (const b of badges.data?.items ?? []) groups.set(b.category, [...(groups.get(b.category) ?? []), b]);

  return (
    <Screen
      refreshing={badges.isRefetching || streaks.isRefetching}
      onRefresh={() => {
        void badges.refetch();
        void streaks.refetch();
      }}
    >
      <Stack.Screen options={{ title: t('badges.title') }} />
      {streaks.data ? (
        <Card tone="feature">
          <Text variant="overline" color="inverseAccent">
            {t('streaks.title')}
          </Text>
          {(['workout', 'logging', 'water'] as const).map((k) => {
            const s = streaks.data[k];
            if (!s) return null;
            return (
              <View key={k} style={styles.between}>
                <Text color="onInverse">{t(`streaks.${k}`, { count: s.current })}</Text>
                <Text variant="caption" color="onInverseMuted">
                  {t('streaks.longest', { count: s.longest })}
                </Text>
              </View>
            );
          })}
          <Text variant="caption" color="onInverseMuted">
            {t('streaks.freeze')}
          </Text>
        </Card>
      ) : null}
      {badges.isPending ? (
        <Loading />
      ) : badges.isError ? (
        <ErrorState error={badges.error} onRetry={() => void badges.refetch()} />
      ) : (
        <>
          <Text color="textMuted">
            {t('badges.count', { earned: badges.data.earnedCount, total: badges.data.total })}
          </Text>
          {[...groups.entries()].map(([category, items]) => (
            <Card key={category}>
              <SectionHeader title={t(`badges.categories.${category}`, { defaultValue: category })} />
              {items.map((b) => (
                <View
                  key={b.code}
                  style={styles.row}
                  accessible
                  accessibilityLabel={`${b.title}. ${b.description}. ${
                    b.earned && b.earnedAt
                      ? t('badges.earnedOn', { date: dayLabel(localDate(new Date(b.earnedAt)), lang) })
                      : t('badges.progress', { current: Math.min(b.current, b.threshold), threshold: b.threshold })
                  }`}
                >
                  <View
                    style={[
                      styles.icon,
                      { borderRadius: radius.pill, backgroundColor: b.earned ? colors.accentSoft : colors.surfaceAlt },
                    ]}
                  >
                    <Ionicons
                      name={b.earned ? badgeIcon(b.icon) : 'lock-closed-outline'}
                      size={22}
                      color={b.earned ? colors.accent : colors.textMuted}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="label" color={b.earned ? 'text' : 'textMuted'}>
                      {b.title}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {b.description}
                    </Text>
                    {b.earned && b.earnedAt ? (
                      <Text variant="caption" color="accent">
                        {t('badges.earnedOn', { date: dayLabel(localDate(new Date(b.earnedAt)), lang) })}
                      </Text>
                    ) : (
                      <View style={styles.progress}>
                        <ProgressBar
                          value={b.progress}
                          label={`${b.title}: ${Math.round(b.progress * 100)}%`}
                          tone="accent"
                        />
                        <Text variant="caption" color="textMuted">
                          {t('badges.progress', {
                            current: formatNum(Math.min(b.current, b.threshold), lang),
                            threshold: formatNum(b.threshold, lang),
                          })}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 6 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  progress: { gap: 4, marginTop: 4 },
});
