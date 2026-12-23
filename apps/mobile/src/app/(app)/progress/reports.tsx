import { ApiError } from '@nutrix/api';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Screen, SectionHeader, Text } from '@/components/ui';
import { InsightList } from '@/features/progress/components/InsightList';
import { exportProgress, type ExportRequest } from '@/features/progress/exportFiles';
import { rangeLabel } from '@/features/progress/format';
import { useWeeklyReports } from '@/features/progress/queries';
import { addDays, localDate } from '@/lib/dates';

/** Weekly reports (prepared on the server every Monday) and CSV/PDF export. */
export default function ReportsScreen() {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const lang = i18n.language;
  const reports = useWeeklyReports();
  const today = localDate();
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  const run = async (id: string, req: ExportRequest) => {
    setRunning(id);
    setError(null);
    try {
      await exportProgress(req);
    } catch (err) {
      setError(err);
    } finally {
      setRunning(null);
    }
  };

  const exports: { id: string; title: string; req: ExportRequest }[] = [
    { id: 'csv', title: t('reports.csv'), req: { kind: 'csv', from: addDays(today, -89), to: today } },
    { id: 'pdfWeek', title: t('reports.pdfWeek'), req: { kind: 'pdf', range: 'week', date: today } },
    { id: 'pdfMonth', title: t('reports.pdfMonth'), req: { kind: 'pdf', range: 'month', date: today } },
  ];

  return (
    <Screen refreshing={reports.isRefetching} onRefresh={() => void reports.refetch()}>
      <Stack.Screen options={{ title: t('reports.title') }} />
      <Card>
        <SectionHeader title={t('reports.export')} />
        <Text variant="caption" color="textMuted">
          {t('reports.exportIntro')}
        </Text>
        {exports.map((e) => (
          <Button
            key={e.id}
            title={running === e.id ? t('reports.exporting') : e.title}
            variant="secondary"
            loading={running === e.id}
            disabled={running !== null && running !== e.id}
            onPress={() => void run(e.id, e.req)}
          />
        ))}
        {error ? (
          <Notice tone="danger">
            {error instanceof ApiError && error.status === 429 ? t('reports.rateLimited') : errorMessage(error, t)}
          </Notice>
        ) : null}
      </Card>

      <SectionHeader title={t('reports.weekly')} />
      <Text variant="caption" color="textMuted">
        {t('reports.weeklyIntro')}
      </Text>
      {reports.isPending ? (
        <Loading />
      ) : reports.isError ? (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      ) : reports.data.items.length === 0 ? (
        <Text color="textMuted">{t('reports.none')}</Text>
      ) : (
        reports.data.items.map((r) => (
          <Card
            key={r.weekStart}
            onPress={() =>
              router.push({ pathname: '/progress/report/[weekStart]', params: { weekStart: r.weekStart } })
            }
            accessibilityLabel={t('reports.week', { range: rangeLabel(r.weekStart, r.weekEnd, lang) })}
          >
            <Text variant="label">{t('reports.week', { range: rangeLabel(r.weekStart, r.weekEnd, lang) })}</Text>
            {r.headline ? <InsightList insights={[r.headline]} /> : null}
          </Card>
        ))
      )}
    </Screen>
  );
}
