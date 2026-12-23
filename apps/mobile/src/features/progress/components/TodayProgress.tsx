import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Card, StatTile, Text } from '@/components/ui';
import { formatHours, formatNum, rangeLabel } from '../format';
import { useDashboardToday } from '../queries';
import { StreakPills } from './StreakPills';
import { InsightList } from './InsightList';

/** Streak pills for the Today header (from /v1/dashboard/today). */
export function TodayStreaks() {
  const dash = useDashboardToday();
  return dash.data ? <StreakPills streaks={dash.data.streaks} /> : null;
}

/** Steps and sleep for today, each opening its log screen; plus the latest weekly report. */
export function TodayProgress() {
  const { t, i18n } = useTranslation('progress');
  const lang = i18n.language;
  const dash = useDashboardToday();
  const d = dash.data;
  return (
    <>
      <View style={styles.tiles}>
        <Card
          onPress={() => router.push('/progress/steps')}
          style={styles.tile}
          accessibilityLabel={t('today.logSteps')}
        >
          <StatTile label={t('today.steps')} value={d?.steps ? formatNum(d.steps.count, lang) : '—'} />
          <Text variant="caption" color="primary">
            {t('today.logSteps')}
          </Text>
        </Card>
        <Card
          onPress={() => router.push('/progress/sleep')}
          style={styles.tile}
          accessibilityLabel={t('today.logSleep')}
        >
          <StatTile
            label={t('today.sleep')}
            value={d?.sleep ? formatHours(d.sleep.hours, lang) : '—'}
            {...(d?.sleep ? { unit: t('recovery.hours') } : {})}
          />
          <Text variant="caption" color="primary">
            {t('today.logSleep')}
          </Text>
        </Card>
      </View>
      {d?.weeklyReport ? (
        <Card
          tone="accent"
          onPress={() =>
            router.push({ pathname: '/progress/report/[weekStart]', params: { weekStart: d.weeklyReport!.weekStart } })
          }
          accessibilityLabel={`${t('today.weeklyReport')}: ${t('reports.week', {
            range: rangeLabel(d.weeklyReport.weekStart, d.weeklyReport.weekEnd, lang),
          })}`}
        >
          <Text variant="overline" color="accent">
            {t('reports.week', { range: rangeLabel(d.weeklyReport.weekStart, d.weeklyReport.weekEnd, lang) })}
          </Text>
          <Text variant="heading">{t('today.weeklyReport')}</Text>
          {d.weeklyReport.headline ? <InsightList insights={[d.weeklyReport.headline]} /> : null}
          <Text variant="label" color="primary">
            {t('today.openReport')}
          </Text>
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flex: 1, padding: 6, gap: 6 },
});
