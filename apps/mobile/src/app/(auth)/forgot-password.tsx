import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { Button, Notice, Screen, Text, TextField } from '@/components/ui';
import { useAuthError } from '@/features/auth/useAuthError';
import { normalizeEmail, validateEmail, type FieldError } from '@/features/auth/validation';

export default function ForgotPassword() {
  const { t } = useTranslation('auth');
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState<FieldError | null>(null);

  const send = useMutation({
    mutationFn: async () => {
      // 202 whether or not the account exists, so the response never reveals who has an account.
      await api.POST('/v1/auth/password/forgot', { body: { email: normalizeEmail(email) } });
    },
    onSuccess: () => router.push({ pathname: '/reset-password', params: { email: normalizeEmail(email) } }),
  });
  const apiError = useAuthError(send.error);

  const submit = () => {
    const e = validateEmail(email);
    setError(e);
    if (!e) send.mutate();
  };

  return (
    <Screen footer={<Button title={t('forgot.submit')} loading={send.isPending} onPress={submit} />}>
      <View style={{ gap: 6 }}>
        <Text variant="title">{t('forgot.title')}</Text>
        <Text color="textMuted">{t('forgot.subtitle')}</Text>
      </View>
      {apiError.banner ? <Notice tone="danger">{apiError.banner}</Notice> : null}
      <TextField
        label={t('fields.email')}
        value={email}
        onChangeText={setEmail}
        error={error ? t(`errors.${error}`) : apiError.fields.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
      <Button
        title={t('forgot.haveCode')}
        variant="ghost"
        onPress={() =>
          router.push({ pathname: '/reset-password', params: email ? { email: normalizeEmail(email) } : {} })
        }
      />
    </Screen>
  );
}
