import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { Button, Notice, Screen, Text, TextField } from '@/components/ui';
import type { TextInputRef } from '@/features/auth/inputRef';
import { useAuthError } from '@/features/auth/useAuthError';
import {
  hasErrors,
  normalizeEmail,
  validateCode,
  validateEmail,
  validateNewPassword,
  type FieldError,
} from '@/features/auth/validation';

export default function ResetPassword() {
  const { t } = useTranslation('auth');
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: FieldError; code?: FieldError; password?: FieldError }>({});
  const [done, setDone] = useState(false);
  const passwordRef = useRef<TextInputRef>(null);

  const reset = useMutation({
    mutationFn: async () => {
      await api.POST('/v1/auth/password/reset', {
        body: { email: normalizeEmail(email), code: code.trim(), newPassword: password },
      });
    },
    onSuccess: () => setDone(true),
  });
  const resend = useMutation({
    mutationFn: async () => {
      await api.POST('/v1/auth/password/forgot', { body: { email: normalizeEmail(email) } });
    },
  });
  const apiError = useAuthError(reset.error ?? resend.error);

  const submit = () => {
    const next: typeof errors = {};
    const e = validateEmail(email);
    if (e) next.email = e;
    const c = validateCode(code);
    if (c) next.code = c;
    const p = validateNewPassword(password, email);
    if (p) next.password = p;
    setErrors(next);
    if (!hasErrors(next)) reset.mutate();
  };

  if (done) {
    return (
      <Screen footer={<Button title={t('reset.toLogin')} onPress={() => router.replace('/login')} />}>
        <Notice tone="success" title={t('reset.successTitle')}>
          {t('reset.successBody')}
        </Notice>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button title={t('reset.submit')} loading={reset.isPending} onPress={submit} />}>
      <View style={{ gap: 6 }}>
        <Text variant="title">{t('reset.title')}</Text>
        <Text color="textMuted">{t('reset.subtitle')}</Text>
      </View>
      {apiError.banner ? <Notice tone="danger">{apiError.banner}</Notice> : null}
      <TextField
        label={t('fields.email')}
        value={email}
        onChangeText={setEmail}
        error={errors.email ? t(`errors.${errors.email}`) : apiError.fields.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
      />
      <TextField
        label={t('reset.code')}
        value={code}
        onChangeText={(s) => setCode(s.replace(/\D/g, '').slice(0, 6))}
        error={errors.code ? t(`errors.${errors.code}`) : apiError.fields.code}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label={t('reset.newPassword')}
        value={password}
        onChangeText={setPassword}
        error={errors.password ? t(`errors.${errors.password}`) : apiError.fields.newPassword}
        helper={t('register.passwordHelper')}
        revealable
        revealLabels={{ show: t('fields.show'), hide: t('fields.hide') }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button
        title={t('reset.resend')}
        variant="ghost"
        loading={resend.isPending}
        disabled={!!validateEmail(email)}
        onPress={() => resend.mutate()}
      />
      {resend.isSuccess ? <Notice tone="success">{t('forgot.subtitle')}</Notice> : null}
    </Screen>
  );
}
