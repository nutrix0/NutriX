import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, ErrorState, Loading, Notice, Screen, SectionHeader, Text, TextField } from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { DayChips } from '@/features/progress/components/DayChips';
import { EntryRow } from '@/features/progress/components/EntryRow';
import { SyncNotice } from '@/features/progress/components/SyncNotice';
import { dayLabel, formatNum } from '@/features/progress/format';
import { mergeSteps, STEPS_MAX, type StepRow } from '@/features/progress/forms';
import { useStepDays } from '@/features/progress/queries';
import { progressOutbox, useProgressSyncStatus } from '@/features/progress/sync';
import { confirm } from '@/features/workouts/confirm';
import { addDays, localDate } from '@/lib/dates';

/** Manual step count per day (a later Health Connect import takes precedence on the server). */
export default function StepsLogScreen() {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const lang = i18n.language;
  const userId = useUserId();
  const today = localDate();
  const [date, setDate] = useState(today);
  const [text, setText] = useState('');
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const list = useStepDays(addDays(today, -13), today);
  const sync = useProgressSyncStatus();
  const rows = mergeSteps(list.data?.days ?? [], sync.entries);

  const save = async () => {
    if (!userId) return;
    const clean = text.replace(/[,\s]/g, '');
    const count = /^\d+$/.test(clean) ? Number(clean) : Number.NaN;
    if (!Number.isInteger(count) || count < 0 || count > STEPS_MAX) {
      setError(true);
      return;
    }
    setError(false);
    await progressOutbox.enqueue(userId, 'steps', {
      localDate: date,
      count,
      source: 'manual',
      clientUpdatedAt: new Date().toISOString(),
    });
    setText('');
    setSaved(true);
    void sync.syncNow();
  };

  const remove = async (row: StepRow) => {
    if (!userId) return;
    const ok = await confirm({
      title: `${t('steps.delete')}?`,
      confirmLabel: t('common:actions.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (!ok) return;
    await progressOutbox.remove(userId, 'steps', {
      localDate: row.localDate,
      count: row.count,
      source: 'manual',
      clientUpdatedAt: new Date().toISOString(),
    });
    void sync.syncNow();
  };

  return (
    <Screen
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
      footer={<Button title={t('steps.save')} onPress={() => void save()} />}
    >
      <Stack.Screen options={{ title: t('steps.title') }} />
      <Text color="textMuted">{t('steps.intro')}</Text>
      <DayChips
        today={today}
        value={date}
        onChange={(d) => {
          setDate(d);
          setSaved(false);
        }}
      />
      <TextField
        label={t('steps.count')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setSaved(false);
        }}
        keyboardType="number-pad"
        maxLength={7}
        placeholder={rows.find((r) => r.localDate === date)?.count.toString()}
        error={error ? t('steps.range') : undefined}
      />
      {saved ? <Notice tone="success">{t('steps.saved')}</Notice> : null}
      <SyncNotice kind="steps" />

      <SectionHeader title={t('steps.recent')} />
      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <Text color="textMuted">{t('steps.empty')}</Text>
      ) : (
        <Card>
          {rows.map((r) => (
            <EntryRow
              key={r.localDate}
              title={dayLabel(r.localDate, lang, true)}
              body={`${formatNum(r.count, lang)} ${t('recovery.steps').toLowerCase()}${
                r.source === 'health_connect' ? ` · ${t('steps.fromHealth')}` : ''
              }`}
              queued={r.queued}
              {...(r.source === 'manual' ? { deleteLabel: t('steps.delete'), onDelete: () => void remove(r) } : {})}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
