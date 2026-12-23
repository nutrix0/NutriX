import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Card, ErrorState, Loading, Notice, Screen, SectionHeader, Text, TextField } from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { DayChips } from '@/features/progress/components/DayChips';
import { EntryRow } from '@/features/progress/components/EntryRow';
import { SyncNotice } from '@/features/progress/components/SyncNotice';
import { dayLabel, formatKg, formatNum } from '@/features/progress/format';
import {
  BODY_FIELDS,
  bodyPayload,
  bodyPayloadFromServer,
  checkBodyForm,
  EMPTY_BODY_FORM,
  measuredAtFor,
  mergeBody,
  type BodyErrors,
  type BodyField,
  type BodyForm,
  type BodyRow,
} from '@/features/progress/forms';
import { useBodyMetrics } from '@/features/progress/queries';
import { progressOutbox, useProgressSyncStatus } from '@/features/progress/sync';
import { confirm } from '@/features/workouts/confirm';
import { addDays, localDate } from '@/lib/dates';
import { ulid } from '@/lib/ulid';

const LABEL: Record<BodyField, string> = {
  weightKg: 'weight',
  waistCm: 'waist',
  chestCm: 'chest',
  armCm: 'arm',
  hipCm: 'hip',
  thighCm: 'thigh',
  neckCm: 'neck',
  bodyFatPct: 'bodyFat',
};
const unitKey = (f: BodyField) => (f === 'weightKg' ? 'kg' : f === 'bodyFatPct' ? 'pct' : 'cm');

/** Weigh-ins and tape measurements (saved on the phone first, uploaded by the progress outbox). */
export default function BodyLogScreen() {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const lang = i18n.language;
  const userId = useUserId();
  const today = localDate();
  const [date, setDate] = useState(today);
  const [form, setForm] = useState<BodyForm>(EMPTY_BODY_FORM);
  const [errors, setErrors] = useState<BodyErrors>({});
  const [saved, setSaved] = useState(false);
  const list = useBodyMetrics(addDays(today, -90), today);
  const sync = useProgressSyncStatus();
  const rows = mergeBody(list.data?.items ?? [], sync.entries);

  const set = (f: keyof BodyForm) => (v: string) => {
    setForm((s) => ({ ...s, [f]: v }));
    setSaved(false);
  };
  const errorText = (f: BodyField) => {
    const e = errors[f];
    return e ? t('body.range', { min: e.min, max: e.max }) : undefined;
  };

  const save = async () => {
    if (!userId) return;
    const { errors: errs, values } = checkBodyForm(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const now = new Date().toISOString();
    await progressOutbox.enqueue(
      userId,
      'body',
      bodyPayload(ulid(), date, measuredAtFor(date, today), values, form.note, now),
    );
    setForm(EMPTY_BODY_FORM);
    setSaved(true);
    void sync.syncNow();
  };

  const remove = async (row: BodyRow) => {
    if (!userId) return;
    const ok = await confirm({
      title: t('body.deleteConfirm'),
      confirmLabel: t('common:actions.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (!ok) return;
    const base = row.server
      ? bodyPayloadFromServer(row.server)
      : bodyPayload(row.clientId, row.localDate, row.measuredAt, row.values, row.note ?? '', new Date().toISOString());
    await progressOutbox.remove(userId, 'body', base);
    void sync.syncNow();
  };

  return (
    <Screen
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
      footer={<Button title={t('body.save')} onPress={() => void save()} />}
    >
      <Stack.Screen options={{ title: t('body.title') }} />
      <Text color="textMuted">{t('body.intro')}</Text>
      <DayChips today={today} value={date} onChange={setDate} />
      <TextField
        label={t('body.weight')}
        value={form.weightKg}
        onChangeText={set('weightKg')}
        keyboardType="decimal-pad"
        suffix={t('body.kg')}
        error={errorText('weightKg')}
        maxLength={6}
      />
      <SectionHeader title={t('body.measurements')} />
      <View style={styles.grid}>
        {BODY_FIELDS.filter((f) => f !== 'weightKg').map((f) => (
          <View key={f} style={styles.cell}>
            <TextField
              label={t(`body.${LABEL[f]}`)}
              value={form[f]}
              onChangeText={set(f)}
              keyboardType="decimal-pad"
              suffix={t(`body.${unitKey(f)}`)}
              error={errorText(f)}
              maxLength={5}
            />
          </View>
        ))}
      </View>
      <TextField label={t('body.note')} value={form.note} onChangeText={set('note')} maxLength={280} />
      {errors.form ? <Notice tone="warning">{t('body.needOne')}</Notice> : null}
      {saved ? <Notice tone="success">{t('body.saved')}</Notice> : null}
      <SyncNotice kind="body" />

      <SectionHeader title={t('body.recent')} />
      {list.isPending ? (
        <Loading />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <Text color="textMuted">{t('body.empty')}</Text>
      ) : (
        <Card>
          {rows.map((r) => (
            <EntryRow
              key={r.clientId}
              title={dayLabel(r.localDate, lang, true)}
              body={BODY_FIELDS.filter((f) => r.values[f] !== undefined)
                .map((f) =>
                  f === 'weightKg'
                    ? `${formatKg(r.values[f]!, lang)} ${t('body.kg')}`
                    : `${t(`body.${LABEL[f]}`)} ${formatNum(r.values[f]!, lang, 1)} ${t(`body.${unitKey(f)}`)}`,
                )
                .join(' · ')}
              note={r.note}
              queued={r.queued}
              deleteLabel={t('body.delete')}
              onDelete={() => void remove(r)}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: '47%', flexGrow: 1 },
});
