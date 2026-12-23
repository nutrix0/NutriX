import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chips, Notice, Screen, TextField } from '@/components/ui';
import { supportErrorKey, useCreateTicket } from '@/features/support/api';
import { LIMITS, TICKET_CATEGORIES, type TicketCategory } from '@/features/support/types';
import { validateTicket, type TicketErrorKey, type TicketField } from '@/features/support/validation';
import { errorMessage } from '@/api/query';
import { announce } from '@/lib/announce';

/** Write to support. Offline sends fail with a clear message and keep what was typed. */
export default function NewTicketScreen() {
  const { t } = useTranslation('support');
  const { t: tc } = useTranslation();
  const create = useCreateTicket();
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory | undefined>(undefined);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Partial<Record<TicketField, TicketErrorKey>>>({});

  const submit = () => {
    const e = validateTicket({ subject, category, message });
    setErrors(e);
    if (Object.keys(e).length || !category) return;
    create.mutate(
      { subject, category, message },
      {
        onSuccess: (ticket) => {
          announce(t('contact.sent', { number: ticket.number }));
          router.replace(`/help/${ticket.id}`);
        },
        onError: (err) => {
          const key = supportErrorKey(err);
          announce(key ? t(key) : errorMessage(err, tc));
        },
      },
    );
  };
  const failure = create.error
    ? (() => {
        const key = supportErrorKey(create.error);
        return key ? t(key) : errorMessage(create.error, tc);
      })()
    : null;

  return (
    <Screen
      footer={
        <Button
          title={create.isPending ? t('contact.sending') : t('contact.send')}
          loading={create.isPending}
          onPress={submit}
        />
      }
    >
      <Stack.Screen options={{ title: t('contact.title') }} />
      {failure ? <Notice tone="danger">{failure}</Notice> : null}
      <TextField
        label={t('contact.subject')}
        helper={t('contact.subjectHelper')}
        value={subject}
        onChangeText={setSubject}
        maxLength={LIMITS.subjectMax}
        error={errors.subject ? t(`errors.${errors.subject}`) : undefined}
        returnKeyType="next"
      />
      <Chips
        label={t('contact.category')}
        options={TICKET_CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}`) }))}
        value={category}
        onChange={setCategory}
        error={errors.category ? t(`errors.${errors.category}`) : undefined}
      />
      <TextField
        label={t('contact.message')}
        helper={t('contact.messageHelper')}
        value={message}
        onChangeText={setMessage}
        multiline
        numberOfLines={6}
        maxLength={LIMITS.messageMax}
        style={{ minHeight: 140, textAlignVertical: 'top' }}
        error={errors.message ? t(`errors.${errors.message}`) : undefined}
      />
    </Screen>
  );
}
