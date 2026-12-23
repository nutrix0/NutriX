import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  Button,
  Card,
  Chips,
  ErrorState,
  Loading,
  Notice,
  Screen,
  SectionHeader,
  Stepper,
  Text,
} from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { DayChips } from '@/features/progress/components/DayChips';
import { EntryRow } from '@/features/progress/components/EntryRow';
import { SyncNotice } from '@/features/progress/components/SyncNotice';
import { dayLabel, formatHours } from '@/features/progress/format';
import { mergeSleep, sleepPayloadFromServer, type SleepRow } from '@/features/progress/forms';
import { useSleepLogs } from '@/features/progress/queries';
import { progressOutbox, useProgressSyncStatus } from '@/features/progress/sync';
import { confirm } from '@/features/workouts/confirm';
import { addDays, localDate } from '@/lib/dates';
import { ulid } from '@/lib/ulid';

const DEFAULT_HOURS = 7.5;

/** One entry per night: choosing a night that already has one edits it. */
export default function SleepLogScreen() {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const lang = i18n.language;
  const userId = useUserId();
  const today = localDate();
  const [date, setDate] = useState(today);
  const list = useSleepLogs(addDays(today, -30), today);
  const sync = useProgressSyncStatus();
  const rows = mergeSleep(list.data?.items ?? [], sync.entries);
  const existing = rows.find((r) => r.localDate === date) ?? null;
  const [draft, setDraft] = useState<{ date: string; hours: number; quality: number | null } | null>(null);
  const hours = draft?.date === date ? draft.hours : (existing?.hours ?? DEFAULT_HOURS);
  const quality = draft?.date === date ? draft.quality : (existing?.quality ?? null);
  const [saved, setSaved] = useState(false);
  const qualities = t('sleep.qualities', { returnObjects: true }) as string[];

  const edit = (patch: Partial<{ hours: number; quality: number | null }>) => {
    setDraft({ date, hours, quality, ...patch });
    setSaved(false);
  };

  const save = async () => {
    if (!userId) return;
    await progressOutbox.enqueue(
      userId,
      'sleep',
      {
        clientId: existing?.clientId ?? ulid(),
        localDate: date,
        hours,
        ...(quality ? { quality } : {}),
        source: 'manual',
        clientUpdatedAt: new Date().toISOString(),
      },
      { serverKnown: !!existing?.server },
    );
    setDraft(null);
    setSaved(true);
    void sync.syncNow();
  };

  const remove = async (row: SleepRow) => {
    if (!userId) return;
    const ok = await confirm({
      title: `${t('sleep.delete')}?`,
      confirmLabel: t('common:actions.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (!ok) return;
    const base = row.server
      ? sleepPayloadFromServer(row.server)
      : {
          clientId: row.clientId,
          localDate: row.localDate,
          hours: row.hours,
          source: 'manual' as const,
          clientUpdatedAt: new Date().toISOString(),
        };
    await progressOutbox.remove(userId, 'sleep', base);
    void sync.syncNow();
  };

  return (
    <Screen
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
      footer={<Button title={t('sleep.save')} onPress={() => void save()} />}
    >
      <Stack.Screen options={{ title: t('sleep.title') }} />
      <Text color="textMuted">{t('sleep.intro')}</Text>
      <DayChips
        today={today}
        value={date}
        onChange={(d) => {
          setDate(d);
          setSaved(false);
        }}
        label={t('sleep.night')}
      />
      {/* A row, so the Stepper's flex fills the width rather than the screen height. */}
      <View style={{ flexDirection: 'row' }}>
        <Stepper
          label={t('sleep.hours')}
          value={hours}
          onChange={(v) => edit({ hours: v })}
          step={0.5}
          min={0.5}
          max={16}
          unit={t('recovery.hours')}
          format={(v) => formatHours(v, lang)}
        />
      </View>
      <Chips
        label={t('sleep.quality')}
        options={qualities.map((label, i) => ({ value: i + 1, label }))}
        value={quality ?? undefined}
        onChange={(v) => edit({ quality: v === quality ? null : v })}
      />
      {saved ? <Notice tone="success">{t('sleep.saved')}</Notice> : null}
      <SyncNotice kind="sleep" />

      <SectionHeader title={t('sleep.recent')} />
      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <Text color="textMuted">{t('sleep.empty')}</Text>
      ) : (
        <Card>
          {rows.map((r) => (
            <EntryRow
              key={r.clientId}
              title={dayLabel(r.localDate, lang, true)}
              body={[
                `${formatHours(r.hours, lang)} ${t('recovery.hours')}`,
                r.quality ? qualities[r.quality - 1] : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              queued={r.queued}
              deleteLabel={t('sleep.delete')}
              onDelete={() => void remove(r)}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
