import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Loading, Notice, Screen, SectionHeader, Text } from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { dayLabel } from '@/features/progress/format';
import {
  addPhoto,
  comparePair,
  deletePhoto,
  listPhotos,
  photosSupported,
  type ProgressPhoto,
} from '@/features/progress/photos';
import { confirm } from '@/features/workouts/confirm';
import { useTheme } from '@/theme/ThemeProvider';

/** Private, on-device progress photos with a first-vs-latest comparison. */
export default function PhotosScreen() {
  const { t, i18n } = useTranslation(['progress', 'common']);
  const lang = i18n.language;
  const { colors, radius } = useTheme();
  const userId = useUserId();
  const list = useQuery({
    queryKey: ['progress', 'photos', userId],
    queryFn: () => listPhotos(userId!),
    enabled: !!userId && photosSupported,
    staleTime: Infinity,
  });
  const photos = photosSupported ? (list.data ?? null) : [];
  const [selected, setSelected] = useState<ProgressPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);

  const reload = () => list.refetch();

  const add = async (source: 'camera' | 'library') => {
    if (!userId) return;
    setBusy(true);
    try {
      const r = await addPhoto(userId, source);
      setDenied(r.status === 'denied');
      if (r.status === 'added') await reload();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: ProgressPhoto) => {
    if (!userId) return;
    const ok = await confirm({
      title: t('photos.delete'),
      body: t('photos.deleteConfirm'),
      confirmLabel: t('common:actions.delete'),
      cancelLabel: t('common:actions.cancel'),
      destructive: true,
    });
    if (!ok) return;
    await deletePhoto(userId, p.id);
    setSelected(null);
    await reload();
  };

  const pair = photos ? comparePair(photos) : null;
  const frame = { borderRadius: radius.md, backgroundColor: colors.surfaceAlt };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('photos.title') }} />
      <Notice tone="info">{t('photos.privacy')}</Notice>
      {!photosSupported ? (
        <Text color="textMuted">{t('photos.web')}</Text>
      ) : (
        <>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button title={t('photos.camera')} loading={busy} onPress={() => void add('camera')} />
            </View>
            <View style={styles.flex}>
              <Button
                title={t('photos.library')}
                variant="secondary"
                disabled={busy}
                onPress={() => void add('library')}
              />
            </View>
          </View>
          {denied ? <Notice tone="warning">{t('photos.denied')}</Notice> : null}
          {photos === null ? (
            <Loading />
          ) : photos.length === 0 ? (
            <Text color="textMuted">{t('photos.empty')}</Text>
          ) : (
            <>
              {pair ? (
                <Card>
                  <SectionHeader title={t('photos.compare')} />
                  <View style={styles.pair}>
                    {pair.map((p, i) => (
                      <View key={p.id} style={styles.flex}>
                        <Image
                          source={{ uri: p.uri }}
                          style={[styles.tall, frame]}
                          contentFit="cover"
                          accessibilityLabel={t('photos.a11y', { date: dayLabel(p.localDate, lang) })}
                        />
                        <Text variant="caption" color="textMuted" align="center">
                          {t(i === 0 ? 'photos.first' : 'photos.latest', { date: dayLabel(p.localDate, lang) })}
                        </Text>
                      </View>
                    ))}
                  </View>
                </Card>
              ) : null}
              {selected ? (
                <Card>
                  <Image
                    source={{ uri: selected.uri }}
                    style={[styles.large, frame]}
                    contentFit="contain"
                    accessibilityLabel={t('photos.a11y', { date: dayLabel(selected.localDate, lang) })}
                  />
                  <Text variant="label" align="center">
                    {dayLabel(selected.localDate, lang, true)}
                  </Text>
                  <Button title={t('photos.delete')} variant="secondary" onPress={() => void remove(selected)} />
                </Card>
              ) : null}
              <View style={styles.grid}>
                {photos.map((p) => (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityLabel={t('photos.a11y', { date: dayLabel(p.localDate, lang) })}
                    accessibilityState={{ selected: selected?.id === p.id }}
                    onPress={() => setSelected(selected?.id === p.id ? null : p)}
                    style={styles.thumbCell}
                  >
                    <Image
                      source={{ uri: p.uri }}
                      style={[
                        styles.thumb,
                        frame,
                        selected?.id === p.id ? { borderWidth: 2, borderColor: colors.primary } : null,
                      ]}
                      contentFit="cover"
                    />
                    <Text variant="caption" color="textMuted" align="center">
                      {dayLabel(p.localDate, lang)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1, gap: 6 },
  pair: { flexDirection: 'row', gap: 10 },
  tall: { width: '100%', aspectRatio: 3 / 4 },
  large: { width: '100%', aspectRatio: 3 / 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumbCell: { width: '31%', gap: 4 },
  thumb: { width: '100%', aspectRatio: 3 / 4 },
});
