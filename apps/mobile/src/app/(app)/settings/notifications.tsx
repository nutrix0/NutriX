import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import {
  Button,
  Card,
  Divider,
  ErrorState,
  Loading,
  Notice,
  Screen,
  SectionHeader,
  Text,
  TextField,
  Toggle,
} from '@/components/ui';
import { isTime } from '@/features/progress/forms';
import { pushSupported, registerForPush, unregisterPush, type PushRegistration } from '@/features/progress/push';
import { useNotificationPreferences, useUpdateNotificationPreferences } from '@/features/progress/queries';
import type { NotificationCategory, NotificationPreferences } from '@/features/progress/types';

const CATEGORIES: NotificationCategory[] = [
  'workout_reminder',
  'meal_logging_reminder',
  'water_reminder',
  'weekly_report',
  'achievements',
  'coach',
  'support',
  'announcements',
  // Offers stay off unless the person turns them on here (campaigns only push to opt-ins).
  'offers',
];

function CategoryCard({
  category,
  prefs,
  onPush,
}: {
  category: NotificationCategory;
  prefs: NotificationPreferences;
  onPush: (on: boolean) => Promise<boolean>;
}) {
  const { t } = useTranslation(['progress', 'common']);
  const update = useUpdateNotificationPreferences();
  const c = prefs.categories[category];
  const [time, setTime] = useState<string | null>(null);
  const value = time ?? c.time ?? '';
  const timeOk = isTime(value);

  return (
    <Card>
      <Text variant="label">{t(`prefs.categories.${category}`)}</Text>
      <Toggle
        label={t('prefs.inbox')}
        value={c.enabled}
        onChange={(enabled) => update.mutate({ categories: { [category]: { enabled } } })}
      />
      {pushSupported ? (
        <Toggle
          label={t('prefs.push')}
          value={c.push}
          disabled={!c.enabled}
          onChange={(push) => {
            void onPush(push).then((ok) => {
              if (ok || !push) update.mutate({ categories: { [category]: { push } } });
            });
          }}
        />
      ) : null}
      {c.time !== null && c.enabled ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <TextField
              label={t('prefs.time')}
              value={value}
              onChangeText={setTime}
              maxLength={5}
              keyboardType="numbers-and-punctuation"
              helper={t('prefs.timeHelp')}
              error={time !== null && !timeOk ? t('prefs.invalidTime') : undefined}
            />
          </View>
          <Button
            title={t('common:actions.save')}
            size="sm"
            variant="secondary"
            disabled={time === null || !timeOk || time === c.time}
            loading={update.isPending}
            onPress={() =>
              update.mutate({ categories: { [category]: { time: value.trim() } } }, { onSuccess: () => setTime(null) })
            }
          />
        </View>
      ) : null}
      {update.isError ? <Notice tone="danger">{errorMessage(update.error, t)}</Notice> : null}
    </Card>
  );
}

/** What to be told about, when, and whether to push it to this phone. */
export default function NotificationSettingsScreen() {
  const { t } = useTranslation(['progress', 'common']);
  const prefs = useNotificationPreferences();
  const update = useUpdateNotificationPreferences();
  const [pushState, setPushState] = useState<PushRegistration | null>(null);
  const [quiet, setQuiet] = useState<{ start: string; end: string } | null>(null);

  const channels = Object.fromEntries(CATEGORIES.map((c) => [c, t(`prefs.categories.${c}`)])) as Record<
    NotificationCategory,
    string
  >;

  /** Turning push on registers this phone first; turning the last one off removes it. */
  const onPush = async (on: boolean, category: NotificationCategory): Promise<boolean> => {
    if (on) {
      const r = await registerForPush(channels);
      setPushState(r);
      return r === 'registered';
    }
    const others = CATEGORIES.filter((c) => c !== category && prefs.data?.categories[c].push);
    if (!others.length) await unregisterPush();
    return true;
  };

  const q = quiet ?? prefs.data?.quietHours ?? { start: '', end: '' };
  const quietOk = isTime(q.start) && isTime(q.end);

  return (
    <Screen refreshing={prefs.isRefetching} onRefresh={() => void prefs.refetch()}>
      <Stack.Screen options={{ title: t('prefs.title') }} />
      <Text color="textMuted">{t('prefs.intro')}</Text>
      {!pushSupported ? <Notice tone="info">{t('prefs.pushWeb')}</Notice> : null}
      {pushState === 'denied' ? <Notice tone="warning">{t('prefs.pushDenied')}</Notice> : null}
      {pushState === 'unavailable' ? <Notice tone="warning">{t('prefs.pushUnavailable')}</Notice> : null}
      {prefs.isPending ? (
        <Loading />
      ) : prefs.isError ? (
        <ErrorState error={prefs.error} onRetry={() => void prefs.refetch()} />
      ) : (
        <>
          {CATEGORIES.map((c) => (
            <CategoryCard key={c} category={c} prefs={prefs.data} onPush={(on) => onPush(on, c)} />
          ))}
          <Card>
            <SectionHeader title={t('prefs.quiet')} />
            <Text variant="caption" color="textMuted">
              {t('prefs.quietIntro')}
            </Text>
            <Divider />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={t('prefs.from')}
                  value={q.start}
                  onChangeText={(start) => setQuiet({ ...q, start })}
                  maxLength={5}
                  keyboardType="numbers-and-punctuation"
                  error={quiet && !isTime(q.start) ? t('prefs.invalidTime') : undefined}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label={t('prefs.to')}
                  value={q.end}
                  onChangeText={(end) => setQuiet({ ...q, end })}
                  maxLength={5}
                  keyboardType="numbers-and-punctuation"
                  error={quiet && !isTime(q.end) ? t('prefs.invalidTime') : undefined}
                />
              </View>
            </View>
            <Button
              title={t('prefs.save')}
              variant="secondary"
              disabled={!quiet || !quietOk}
              loading={update.isPending}
              onPress={() =>
                update.mutate(
                  { quietHours: { start: q.start.trim(), end: q.end.trim() } },
                  { onSuccess: () => setQuiet(null) },
                )
              }
            />
            {update.isError ? <Notice tone="danger">{errorMessage(update.error, t)}</Notice> : null}
          </Card>
        </>
      )}
    </Screen>
  );
}
