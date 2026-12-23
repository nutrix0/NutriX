import { data } from '@nutrix/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Notice, Screen, TextField } from '@/components/ui';
import { useAuthError } from '@/features/auth/useAuthError';
import { hasErrors, validateNewPassword, type FieldError } from '@/features/auth/validation';
import type { TextInputRef } from '@/features/auth/inputRef';

export default function ChangePassword() {
  const { t } = useTranslation('profile');
  const { t: ta } = useTranslation('auth');
  const { state } = useAuth();
  const qc = useQueryClient();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: FieldError; next?: FieldError; confirm?: FieldError }>({});
  const nextRef = useRef<TextInputRef>(null);
  const confirmRef = useRef<TextInputRef>(null);
  const email = state.status === 'signedIn' ? state.user.email : '';

  const change = useMutation({
    mutationFn: async () =>
      data(await api.POST('/v1/auth/password/change', { body: { currentPassword: current, newPassword: next } })),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setConfirm('');
      void qc.invalidateQueries({ queryKey: keys.sessionsList });
    },
  });
  const apiError = useAuthError(change.error);

  if (state.status === 'signedIn' && !state.user.hasPassword) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('password.title') }} />
        <Notice tone="info">{t('password.googleOnly')}</Notice>
      </Screen>
    );
  }

  const submit = () => {
    const e: typeof errors = {};
    if (!current) e.current = 'passwordRequired';
    const n = validateNewPassword(next, email);
    if (n) e.next = n;
    if (!e.next && next !== confirm) e.confirm = 'passwordsDiffer';
    setErrors(e);
    if (!hasErrors(e)) change.mutate();
  };

  const revealLabels = { show: ta('fields.show'), hide: ta('fields.hide') };
  return (
    <Screen footer={<Button title={t('password.submit')} loading={change.isPending} onPress={submit} />}>
      <Stack.Screen options={{ title: t('password.title') }} />
      {change.isSuccess ? (
        <Notice tone="success">
          {change.data.otherSessionsRevoked > 0
            ? t('password.successOthers', { count: change.data.otherSessionsRevoked })
            : t('password.success')}
        </Notice>
      ) : null}
      {apiError.banner ? <Notice tone="danger">{apiError.banner}</Notice> : null}
      <TextField
        label={t('password.current')}
        value={current}
        onChangeText={setCurrent}
        error={errors.current ? ta(`errors.${errors.current}`) : apiError.fields.currentPassword}
        revealable
        revealLabels={revealLabels}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        onSubmitEditing={() => nextRef.current?.focus()}
      />
      <TextField
        ref={nextRef}
        label={t('password.new')}
        value={next}
        onChangeText={setNext}
        error={errors.next ? ta(`errors.${errors.next}`) : apiError.fields.newPassword}
        helper={ta('register.passwordHelper')}
        revealable
        revealLabels={revealLabels}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
      />
      <TextField
        ref={confirmRef}
        label={t('password.confirm')}
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm ? ta(`errors.${errors.confirm}`) : undefined}
        revealable
        revealLabels={revealLabels}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
    </Screen>
  );
}
