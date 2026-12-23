import { router } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text } from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { ratingStore, shouldAskForRating, type RatingState } from '../rating';
import { StarRating } from './StarRating';

/** Changes whenever the rating memory changes, so the card re-reads it. */
let version = 0;
const subscribe = (l: () => void) =>
  ratingStore.subscribe(() => {
    version++;
    l();
  });
const getVersion = () => version;

/**
 * "Enjoying NutriX?" on Today, only after a recent good moment and at most once in 60 days (see
 * `shouldAskForRating`). A star opens the feedback screen with that rating; "Not now" stops asking.
 */
export function RatingNudge() {
  const { t } = useTranslation('support');
  const userId = useUserId();
  const changed = useSyncExternalStore(subscribe, getVersion, getVersion);
  const [state, setState] = useState<{ for: string; value: RatingState | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void ratingStore.read(userId).then((value) => {
      if (live) setState({ for: userId, value });
    });
    return () => {
      live = false;
    };
  }, [userId, changed]);

  const visible = !!userId && state?.for === userId && shouldAskForRating(state.value);
  useEffect(() => {
    if (visible && userId) void ratingStore.prompted(userId);
  }, [visible, userId]);
  if (!visible || !userId) return null;

  return (
    <Card tone="soft">
      <View style={styles.gap}>
        <Text variant="heading">{t('nudge.title')}</Text>
        <Text color="textMuted">{t('nudge.body')}</Text>
        <StarRating
          value={null}
          onChange={(rating) =>
            router.push({ pathname: '/help/feedback', params: { rating: String(rating), screen: 'today_nudge' } })
          }
        />
        <Button title={t('nudge.later')} variant="ghost" size="sm" onPress={() => void ratingStore.dismissed(userId)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ gap: { gap: 10 } });
