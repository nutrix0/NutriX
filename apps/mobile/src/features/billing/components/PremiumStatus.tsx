import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Notice, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDay } from '../format';
import type { Entitlement } from '../types';

/**
 * The current subscription: plan, where it was bought, renewal or end date, payment problems, and how to manage
 * it. Play subscriptions open Play's management page; website ones are managed on the website (no link here).
 */
export function PremiumStatus({
  entitlement,
  cached,
  onManage,
}: {
  entitlement: Entitlement;
  cached: boolean;
  onManage?: () => void;
}) {
  const { t, i18n } = useTranslation('billing');
  const { colors } = useTheme();
  const lang = i18n.language;
  const { source, planId, currentPeriodEnd, cancelAtPeriodEnd, graceUntil, status } = entitlement;

  let when: string | null = null;
  if (currentPeriodEnd) {
    const date = formatDay(currentPeriodEnd, lang);
    when =
      source === 'grant'
        ? t('status.endsGrant', { date })
        : cancelAtPeriodEnd
          ? t('status.ends', { date })
          : t('status.renews', { date });
  }

  return (
    <Card tone="primary" accessibilityLabel={t('status.title')}>
      <View style={styles.head}>
        <Ionicons name="sparkles" size={22} color={colors.primary} />
        <Text variant="heading" style={styles.flex}>
          {t('status.title')}
        </Text>
      </View>
      <View style={styles.lines}>
        {planId ? <Text variant="label">{t(`status.plan_${planId}`)}</Text> : null}
        {source ? (
          <Text variant="caption" color="textMuted">
            {t(`status.source_${source}`)}
          </Text>
        ) : null}
        {when ? <Text variant="caption">{when}</Text> : null}
      </View>
      {status === 'grace' && graceUntil ? (
        <Notice tone="warning">
          {t(source === 'play' ? 'status.grace' : 'status.graceWeb', { date: formatDay(graceUntil, lang) })}
        </Notice>
      ) : null}
      {source === 'razorpay' ? (
        <Text variant="caption" color="textMuted">
          {t('status.manageWeb')}
        </Text>
      ) : null}
      {source === 'play' ? (
        onManage ? (
          <Button title={t('manage')} variant="secondary" size="sm" onPress={onManage} />
        ) : (
          <Text variant="caption" color="textMuted">
            {t('status.managePlay')}
          </Text>
        )
      ) : null}
      {cached ? (
        <Text variant="caption" color="textMuted">
          {t('status.cached')}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  lines: { gap: 2, marginTop: 8, marginBottom: 8 },
});
