import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, Notice, Screen, Text } from '@/components/ui';
import { MemoriesRow } from '@/features/coach/components/MemoriesRow';
import { formatDateTime } from '@/features/profile/hooks';
import { SettingsGroup, SettingsRow } from '@/features/profile/SettingsRow';
import { config } from '@/lib/config';
import { unregisterPush } from '@/features/progress/push';
import { useTheme } from '@/theme/ThemeProvider';
import { DeletionBanner } from '@/features/privacy/components/DeletionNotices';
import { PremiumBadge, PremiumRow } from '@/features/billing/components/PremiumRow';

export default function ProfileTab() {
  const { t } = useTranslation('profile');
  const { state, signOut, reloadMe } = useAuth();
  const { colors } = useTheme();
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  if (state.status !== 'signedIn') return null;
  const user = state.user;

  return (
    <Screen
      edges={[]}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void reloadMe().finally(() => setRefreshing(false));
      }}
    >
      <Card>
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="person" size={28} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text variant="heading" numberOfLines={1}>
              {user.displayName ?? user.email}
            </Text>
            {user.displayName ? (
              <Text color="textMuted" numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
            <Text variant="caption" color="textMuted">
              {t('memberSince', { date: formatDateTime(user.createdAt, false) })}
            </Text>
            <PremiumBadge />
          </View>
          {user.emailVerified ? (
            <View style={styles.badge} accessibilityLabel={t('verified')}>
              <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              <Text variant="caption" color="primary">
                {t('verified')}
              </Text>
            </View>
          ) : null}
        </View>
      </Card>
      <DeletionBanner />
      {!user.emailVerified ? (
        <Notice tone="warning" title={t('emailNotVerified')}>
          <Button
            title={t('verifyNow')}
            size="sm"
            variant="secondary"
            onPress={() => router.push('/settings/verify-email')}
          />
        </Notice>
      ) : null}

      <PremiumRow />

      <SettingsGroup title={t('sections.you')}>
        <SettingsRow
          icon="clipboard-outline"
          title={t('links.answers')}
          hint={t('links.answersHint')}
          onPress={() => router.push('/edit-profile/basics')}
        />
        <SettingsRow
          icon="medkit-outline"
          title={t('links.health')}
          hint={t('links.healthHint')}
          onPress={() => router.push('/health')}
        />
        <SettingsRow
          icon="speedometer-outline"
          title={t('links.targets')}
          hint={t('links.targetsHint')}
          onPress={() => router.push('/targets')}
        />
      </SettingsGroup>

      <SettingsGroup title={t('sections.settings')}>
        <SettingsRow
          icon="options-outline"
          title={t('links.preferences')}
          hint={t('links.preferencesHint')}
          onPress={() => router.push('/settings/preferences')}
        />
        <SettingsRow
          icon="notifications-outline"
          title={t('links.notifications')}
          hint={t('links.notificationsHint')}
          onPress={() => router.push('/settings/notifications')}
        />
        <SettingsRow
          icon="shield-checkmark-outline"
          title={t('links.privacy')}
          hint={t('links.privacyHint')}
          onPress={() => router.push('/settings/privacy')}
        />
        <MemoriesRow />
      </SettingsGroup>

      <SettingsGroup title={t('sections.account')}>
        <SettingsRow
          icon="phone-portrait-outline"
          title={t('links.sessions')}
          onPress={() => router.push('/settings/sessions')}
        />
        {user.hasPassword ? (
          <SettingsRow
            icon="key-outline"
            title={t('links.password')}
            onPress={() => router.push('/settings/password')}
          />
        ) : null}
        {!user.emailVerified ? (
          <SettingsRow
            icon="mail-unread-outline"
            title={t('links.verifyEmail')}
            onPress={() => router.push('/settings/verify-email')}
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title={t('support:title')}>
        <SettingsRow
          icon="chatbubbles-outline"
          title={t('support:title')}
          hint={t('support:rowHint')}
          onPress={() => router.push('/help')}
        />
      </SettingsGroup>

      <SettingsGroup title={t('sections.privacy')}>
        <SettingsRow
          icon="document-text-outline"
          title={t('links.terms')}
          onPress={() => router.push('/settings/legal/terms')}
        />
        <SettingsRow
          icon="lock-closed-outline"
          title={t('links.privacyNotice')}
          onPress={() => router.push('/settings/legal/privacy-notice')}
        />
        <SettingsRow
          icon="heart-outline"
          title={t('links.healthDisclaimer')}
          onPress={() => router.push('/settings/legal/health-disclaimer')}
        />
        <SettingsRow
          icon="download-outline"
          title={t('links.myData')}
          hint={t('links.myDataHint')}
          onPress={() => router.push('/settings/my-data')}
        />
        {!user.deletionScheduledFor ? (
          <SettingsRow
            icon="trash-outline"
            tone="danger"
            title={t('links.deleteAccount')}
            hint={t('links.deleteAccountHint')}
            onPress={() => router.push('/settings/delete-account')}
          />
        ) : null}
      </SettingsGroup>

      <Button
        title={signingOut ? t('signingOut') : t('signOut')}
        variant="secondary"
        loading={signingOut}
        onPress={() => {
          setSigningOut(true);
          // Stop pushes to this phone for this account, then end the session.
          void unregisterPush()
            .then(signOut)
            .finally(() => setSigningOut(false));
        }}
      />
      <Text variant="caption" color="textMuted" align="center">
        {t('common:disclaimer')}
      </Text>
      <Text variant="caption" color="textMuted" align="center">
        {t('version', { version: config.appVersion })}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
