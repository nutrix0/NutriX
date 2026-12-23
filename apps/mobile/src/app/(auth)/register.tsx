import { data } from '@nutrix/api';
import { useMutation, useQueries } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Divider, Notice, Screen, Text, TextField } from '@/components/ui';
import { Checkbox } from '@/features/auth/Checkbox';
import { DobField } from '@/features/auth/DobField';
import type { TextInputRef } from '@/features/auth/inputRef';
import { useAuthError } from '@/features/auth/useAuthError';
import {
  hasErrors,
  normalizeEmail,
  parseDob,
  validateRegister,
  type DobParts,
  type RegisterErrors,
} from '@/features/auth/validation';
import { currentLanguage } from '@/i18n';
import { config } from '@/lib/config';
import { deviceTimeZone } from '@/lib/dates';

export default function Register() {
  const { t } = useTranslation('auth');
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [dob, setDob] = useState<DobParts>({ day: '', month: '', year: '' });
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const passwordRef = useRef<TextInputRef>(null);

  // The exact versions of the terms and privacy notice shown here are recorded with the consent.
  const lang = currentLanguage();
  const [terms, privacy] = useQueries({
    queries: (['terms', 'privacy-notice'] as const).map((doc) => ({
      queryKey: [...keys.legal(doc), lang],
      queryFn: async () => data(await api.GET('/v1/legal/{doc}', { params: { path: { doc } } })),
      staleTime: 5 * 60_000,
    })),
  });
  const noticesReady = !!terms?.data && !!privacy?.data;
  const noticesFailed = !!terms?.isError || !!privacy?.isError;
  const isDraft = terms?.data?.status === 'draft' || privacy?.data?.status === 'draft';

  const register = useMutation({
    mutationFn: async () => {
      if (!terms?.data || !privacy?.data) throw new Error('notices not loaded');
      return data(
        await api.POST('/v1/auth/register', {
          body: {
            email: normalizeEmail(email),
            password,
            dob: parseDob(dob) ?? '',
            locale: currentLanguage(),
            timezone: deviceTimeZone(),
            consents: { termsVersion: terms.data.version, privacyNoticeVersion: privacy.data.version },
            device: { platform: Platform.OS === 'web' ? 'web' : 'android', appVersion: config.appVersion },
          },
        }),
      );
    },
    onSuccess: (result) => signIn(result),
    onError: (err) => {
      // If the notices changed while the form was open, fetch the new versions before retrying.
      if ((err as { code?: string }).code === 'NOTICE_VERSION_MISMATCH') {
        setAccepted(false);
        void terms?.refetch();
        void privacy?.refetch();
      }
    },
  });
  const apiError = useAuthError(register.error);

  const submit = () => {
    const next = validateRegister({ email, password, dob, acceptedTerms: accepted });
    setErrors(next);
    if (!hasErrors(next) && noticesReady) register.mutate();
  };

  const fieldError = (field: keyof RegisterErrors, serverField?: string) =>
    errors[field] ? t(`errors.${errors[field]}`) : serverField ? apiError.fields[serverField] : undefined;

  return (
    <Screen
      footer={
        <Button title={t('register.submit')} loading={register.isPending} disabled={!noticesReady} onPress={submit} />
      }
    >
      <View style={{ gap: 10, marginBottom: 4 }}>
        <Text variant="display">{t('register.title')}</Text>
        <Divider accent />
        <Text color="textMuted">{t('register.subtitle')}</Text>
      </View>
      {apiError.banner ? <Notice tone="danger">{apiError.banner}</Notice> : null}
      <TextField
        label={t('fields.email')}
        value={email}
        onChangeText={setEmail}
        error={fieldError('email', 'email')}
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
        error={fieldError('password', 'password')}
        helper={t('register.passwordHelper')}
        revealable
        revealLabels={{ show: t('fields.show'), hide: t('fields.hide') }}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
      />
      <DobField value={dob} onChange={setDob} error={fieldError('dob', 'dob')} />

      <View style={{ gap: 8 }}>
        {noticesFailed ? (
          <Notice tone="danger" title={t('register.noticesFailed')}>
            <Button
              title={t('common:actions.retry')}
              variant="secondary"
              size="sm"
              onPress={() => {
                void terms?.refetch();
                void privacy?.refetch();
              }}
            />
          </Notice>
        ) : !noticesReady ? (
          <Text variant="caption" color="textMuted">
            {t('register.loadingNotices')}
          </Text>
        ) : null}
        <Checkbox
          checked={accepted}
          onChange={setAccepted}
          label={t('register.consent')}
          error={errors.consents ? t(`errors.${errors.consents}`) : undefined}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          <Button
            title={t('register.readTerms')}
            variant="ghost"
            size="sm"
            onPress={() => router.push('/legal/terms')}
          />
          <Button
            title={t('register.readPrivacy')}
            variant="ghost"
            size="sm"
            onPress={() => router.push('/legal/privacy-notice')}
          />
        </View>
        {isDraft ? (
          <Text variant="caption" color="warning">
            {t('register.draftNotice')}
          </Text>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Text color="textMuted">{t('register.haveAccount')}</Text>
        <Link href="/login" replace accessibilityRole="link">
          <Text variant="label" color="primary">
            {t('register.signIn')}
          </Text>
        </Link>
      </View>
    </Screen>
  );
}
