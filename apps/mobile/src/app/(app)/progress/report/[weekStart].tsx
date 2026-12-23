import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Card, ErrorState, Loading, Screen, SectionHeader, Text } from '@/components/ui';
import { InsightList } from '@/features/progress/components/InsightList';
import {
  ActivityCard,
  FoodCard,
  RecoveryCard,
  WaterCard,
  WeightCard,
  WorkoutsCard,
} from '@/features/progress/components/SummaryCards';
import { rangeLabel } from '@/features/progress/format';
import { useWeeklyReport } from '@/features/progress/queries';

/** One weekly report: the stored summary for that week. */
export default function WeeklyReportScreen() {
  const { t, i18n } = useTranslation('progress');
  const { weekStart } = useLocalSearchParams<{ weekStart: string }>();
  const report = useWeeklyReport(weekStart ?? '');
  const title = report.data
    ? t('reports.week', { range: rangeLabel(report.data.weekStart, report.data.weekEnd, i18n.language) })
    : t('reports.title');
  return (
    <Screen refreshing={report.isRefetching} onRefresh={() => void report.refetch()}>
      <Stack.Screen options={{ title }} />
      {report.isPending ? (
        <Loading />
      ) : report.isError ? (
        <ErrorState error={report.error} onRetry={() => void report.refetch()} />
      ) : (
        <>
          <Card tone="feature">
            <Text variant="overline" color="inverseAccent">
              {t('reports.headline')}
            </Text>
            <Text variant="heading" color="onInverse">
              {title}
            </Text>
            {report.data.headline ? <Text color="onInverseMuted">{report.data.headline.message}</Text> : null}
          </Card>
          {report.data.summary.insights.length ? (
            <Card>
              <SectionHeader title={t('insights.title')} />
              <InsightList insights={report.data.summary.insights} />
            </Card>
          ) : null}
          <WeightCard summary={report.data.summary} readOnly />
          <FoodCard summary={report.data.summary} />
          <WaterCard summary={report.data.summary} />
          <WorkoutsCard summary={report.data.summary} readOnly />
          <RecoveryCard summary={report.data.summary} />
          <ActivityCard summary={report.data.summary} />
        </>
      )}
    </Screen>
  );
}
