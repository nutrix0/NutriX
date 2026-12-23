import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Divider, Notice, Screen, SectionHeader, Text, TextField } from '@/components/ui';
import { Checkbox } from '@/features/auth/Checkbox';
import {
  confirmBody,
  confirmMethod,
  isWrongSecret,
  useRequestDeletion,
  useSendDeletionCode,
  validateConfirm,
  deletionNotice,
} from '@/features/privacy/deletion';
import { tap } from '@/features/workouts/haptics';

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 4 }}>
      {items.map((s) => (
        <Text key={s} variant="caption">
          {`• ${s}`}
        </Text>
      ))}
    </View>
  );
}

/**
 * Delete account (Play requires this in the app; DPDP right to erasure). Explains what is erased and the 30-day
 * grace, confirms with the password (or an emailed code for Google-only accounts), then signs out.
 */
export default function DeleteAccountScreen() {
  const { t, i18n } = useTranslation(['profile', 'common']);
  const { state, signOut } = useAuth();
  const request = useRequestDeletion();
  const sendCode = useSendDeletionCode();
  const [secret, setSecret] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [errors, setErrors] = useState<{ secret?: string; understood?: string }>({});
  const { t: ta } = useTranslation('auth');

  if (state.status !== 'signedIn') return null;
  const me = state.user;
  const method = confirmMethod(me);

  const submit = () => {
    const e: typeof errors = {};
    const problem = validateConfirm(method, secret);
    if (problem) e.secret = t(problem === 'required' ? 'deletion.required' : 'deletion.codeFormat');
    if (!understood) e.understood = t('deletion.understandRequired');
    setErrors(e);
    if (e.secret || e.understood) {
      tap('warning');
      return;
    }
    request.mutate(confirmBody(method, secret), {
      onError: () => tap('warning'),
      onSuccess: async (status) => {
        if (status.status !== 'scheduled') return;
        tap('success');
        // The server has already ended every session (and dropped this phone's push token); clear the local copy
        // and confirm on the welcome screen.
        await deletionNotice.save(status.scheduledFor);
        await signOut();
      },
    });
  };

  const wrong = request.isError && isWrongSecret(request.error);
  const secretError =
    errors.secret ?? (wrong ? t(method === 'password' ? 'deletion.wrongPassword' : 'deletion.wrongCode') : undefined);
  const banner = request.isError && !wrong ? errorMessage(request.error, t) : null;
  const codeTime = sendCode.data
    ? new Date(sendCode.data.expiresAt).toLocaleTimeString(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', {
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <Screen
      footer={
        <Button
          title={t('deletion.submit')}
          variant="danger"
          loading={request.isPending}
          disabled={method === 'code' && !sendCode.isSuccess}
          onPress={submit}
        />
      }
    >
      <Stack.Screen options={{ title: t('deletion.title') }} />
      <Text>{t('deletion.intro')}</Text>

      <Card>
        <SectionHeader title={t('deletion.whatTitle')} />
        <Bullets items={t('deletion.what', { returnObjects: true }) as string[]} />
        <Divider />
        <SectionHeader title={t('deletion.whenTitle')} />
        <Bullets items={t('deletion.when', { returnObjects: true }) as string[]} />
        <Text variant="caption" color="textMuted">
          {t('deletion.keep')}
        </Text>
      </Card>
      <Notice tone="warning">{t('deletion.subscriptions')}</Notice>
      <Notice tone="info">{t('deletion.photos')}</Notice>
      <Button title={t('deletion.exportFirst')} variant="ghost" onPress={() => router.push('/settings/my-data')} />

      <SectionHeader title={t('deletion.confirmTitle')} />
      {method === 'password' ? (
        <TextField
          label={t('deletion.password')}
          helper={t('deletion.passwordHelp')}
          value={secret}
          onChangeText={(v) => {
            setSecret(v);
            if (errors.secret) setErrors((e) => ({ ...e, secret: undefined }));
          }}
          error={secretError}
          revealable
          revealLabels={{ show: ta('fields.show'), hide: ta('fields.hide') }}
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
      ) : (
        <View style={{ gap: 10 }}>
          <Text variant="caption">{t('deletion.codeIntro', { email: me.email })}</Text>
          <Button
            title={sendCode.isSuccess ? t('deletion.resendCode') : t('deletion.sendCode')}
            variant="secondary"
            loading={sendCode.isPending}
            onPress={() => sendCode.mutate()}
          />
          {codeTime ? <Notice tone="success">{t('deletion.codeSent', { time: codeTime })}</Notice> : null}
          {sendCode.isError ? <Notice tone="danger">{errorMessage(sendCode.error, t)}</Notice> : null}
          {sendCode.isSuccess ? (
            <TextField
              label={t('deletion.code')}
              value={secret}
              onChangeText={(v) => {
                setSecret(v.replace(/\D/g, '').slice(0, 6));
                if (errors.secret) setErrors((e) => ({ ...e, secret: undefined }));
              }}
              error={secretError}
              keyboardType="number-pad"
              inputMode="numeric"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
            />
          ) : null}
        </View>
      )}
      <Checkbox
        checked={understood}
        onChange={(v) => {
          setUnderstood(v);
          if (v) setErrors((e) => ({ ...e, understood: undefined }));
        }}
        label={t('deletion.understand')}
        error={errors.understood}
      />
      {banner ? <Notice tone="danger">{banner}</Notice> : null}
    </Screen>
  );
}
