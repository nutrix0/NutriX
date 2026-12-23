import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/api/query';
import { Button, Notice, Screen, Text, TextField } from '@/components/ui';
import { useUserId } from '@/features/nutrition/sync';
import { supportErrorKey, useSendFeedback } from '@/features/support/api';
import { StarRating } from '@/features/support/components/StarRating';
import { ratingStore } from '@/features/support/rating';
import { LIMITS } from '@/features/support/types';
import { announce } from '@/lib/announce';

const parseRating = (raw: string | undefined) => {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

/** Rate NutriX (1–5) with an optional message. Opened from Help or from the gentle prompt on Today. */
export default function FeedbackScreen() {
  const { t } = useTranslation('support');
  const { t: tc } = useTranslation();
  const params = useLocalSearchParams<{ rating?: string; screen?: string }>();
  const userId = useUserId();
  const send = useSendFeedback();
  const [rating, setRating] = useState<number | null>(parseRating(params.rating));
  const [message, setMessage] = useState('');
  const [missing, setMissing] = useState(false);

  const submit = () => {
    if (!rating) {
      setMissing(true);
      return;
    }
    send.mutate(
      { rating, message, screen: params.screen ?? 'help' },
      {
        onSuccess: () => {
          if (userId) void ratingStore.rated(userId);
          announce(t('feedback.thanks'));
        },
        onError: (err) => {
          const key = supportErrorKey(err);
          announce(key ? t(key) : errorMessage(err, tc));
        },
      },
    );
  };

  if (send.isSuccess) {
    return (
      <Screen footer={<Button title={tc('actions.done')} onPress={() => router.back()} />}>
        <Stack.Screen options={{ title: t('feedback.title') }} />
        <Notice tone="success">{t('feedback.thanks')}</Notice>
      </Screen>
    );
  }
  const failure = send.error
    ? (() => {
        const key = supportErrorKey(send.error);
        return key ? t(key) : errorMessage(send.error, tc);
      })()
    : null;

  return (
    <Screen footer={<Button title={t('feedback.send')} loading={send.isPending} onPress={submit} />}>
      <Stack.Screen options={{ title: t('feedback.title') }} />
      {failure ? <Notice tone="danger">{failure}</Notice> : null}
      <Text variant="heading">{t('feedback.question')}</Text>
      <StarRating
        value={rating}
        onChange={(n) => {
          setRating(n);
          setMissing(false);
        }}
        error={missing ? t('feedback.ratingRequired') : undefined}
      />
      <TextField
        label={t('feedback.message')}
        helper={t('feedback.messageHelper')}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={LIMITS.feedbackMax}
        style={{ minHeight: 100, textAlignVertical: 'top' }}
      />
    </Screen>
  );
}
