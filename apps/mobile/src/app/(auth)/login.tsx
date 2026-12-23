import { data } from '@nutrix/api';
import { useMutation } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Divider, Notice, Screen, Text, TextField } from '@/components/ui';
import { useAuthError } from '@/features/auth/useAuthError';
import { normalizeEmail, validateEmail, type FieldError } from '@/features/auth/validation';
import { config } from '@/lib/config';
import type { TextInputRef } from '@/features/auth/inputRef';

export default function Login() {
  const { t } = useTranslation('auth');
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: FieldError; password?: FieldError }>({});
  const passwordRef = useRef<TextInputRef>(null);

  const login = useMutation({
    mutationFn: async () =>
      data(
        await api.POST('/v1/auth/login', {
          body: {
            email: normalizeEmail(email),
            password,
            device: { platform: Platform.OS === 'web' ? 'web' : 'android', appVersion: config.appVersion },
          },
        }),
      ),
    onSuccess: (result) => signIn(result),
  });
  const apiError = useAuthError(login.error);

  const submit = () => {
    const next: typeof errors = {};
    const e = validateEmail(email);
    if (e) next.email = e;
    if (!password) next.password = 'passwordRequired';
    setErrors(next);
    if (Object.keys(next).length === 0) login.mutate();
  };

  return (
    <Screen footer={<Button title={t('login.submit')} loading={login.isPending} onPress={submit} />}>
      <View style={{ gap: 10, marginBottom: 4 }}>
        <Text variant="display">{t('login.title')}</Text>
        <Divider accent />
        <Text color="textMuted">{t('login.subtitle')}</Text>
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
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label={t('fields.password')}
        value={password}
        onChangeText={setPassword}
        error={errors.password ? t(`errors.${errors.password}`) : apiError.fields.password}
        revealable
        revealLabels={{ show: t('fields.show'), hide: t('fields.hide') }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button
        title={t('login.forgot')}
        variant="ghost"
        onPress={() =>
          router.push({ pathname: '/forgot-password', params: email ? { email: normalizeEmail(email) } : {} })
        }
      />
      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Text color="textMuted">{t('login.noAccount')}</Text>
        <Link href="/register" replace accessibilityRole="link">
          <Text variant="label" color="primary">
            {t('login.createAccount')}
          </Text>
        </Link>
      </View>
    </Screen>
  );
}
