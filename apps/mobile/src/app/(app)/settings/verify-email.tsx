import { data } from '@nutrix/api';
import { useMutation } from '@tanstack/react-query';
import { Stack, router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Notice, Screen, Text, TextField } from '@/components/ui';
import { useAuthError } from '@/features/auth/useAuthError';
import { validateCode, type FieldError } from '@/features/auth/validation';

export default function VerifyEmail() {
  const { t } = useTranslation('profile');
  const { t: ta } = useTranslation('auth');
  const { state, reloadMe } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<FieldError | null>(null);
  const user = state.status === 'signedIn' ? state.user : null;

  const request = useMutation({
    mutationFn: async () => data(await api.POST('/v1/auth/email/verify/request')),
    onSuccess: (r) => {
      if (r.alreadyVerified) void reloadMe();
    },
  });
  const confirm = useMutation({
    mutationFn: async () => data(await api.POST('/v1/auth/email/verify/confirm', { body: { code: code.trim() } })),
    onSuccess: () => reloadMe(),
  });
  const apiError = useAuthError(confirm.error ?? request.error);

  if (user?.emailVerified) {
    return (
      <Screen footer={<Button title={ta('common:actions.done')} onPress={() => router.back()} />}>
        <Stack.Screen options={{ title: t('verify.title') }} />
        <Notice tone="success">{confirm.isSuccess ? t('verify.success') : t('verify.already')}</Notice>
      </Screen>
    );
  }

  const submit = () => {
    const e = validateCode(code);
    setError(e);
    if (!e) confirm.mutate();
  };

  const sent = request.isSuccess && !request.data.alreadyVerified;
  return (
    <Screen
      footer={sent ? <Button title={t('verify.submit')} loading={confirm.isPending} onPress={submit} /> : undefined}
    >
      <Stack.Screen options={{ title: t('verify.title') }} />
      <Text color="textMuted">{t('verify.intro', { email: user?.email ?? '' })}</Text>
      {apiError.banner ? <Notice tone="danger">{apiError.banner}</Notice> : null}
      {sent ? <Notice tone="success">{t('verify.sent')}</Notice> : null}
      <Button
        title={sent ? t('verify.resend') : t('verify.send')}
        variant={sent ? 'ghost' : 'primary'}
        loading={request.isPending}
        onPress={() => request.mutate()}
      />
      {sent ? (
        <TextField
          label={t('verify.code')}
          value={code}
          onChangeText={(s) => setCode(s.replace(/\D/g, '').slice(0, 6))}
          error={error ? ta(`errors.${error}`) : apiError.fields.code}
          keyboardType="number-pad"
          maxLength={6}
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
      ) : null}
    </Screen>
  );
}
