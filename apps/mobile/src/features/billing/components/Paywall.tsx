import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Divider, Notice, Pill, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';
import { formatPaise, localized, sortPlans, splitBenefits } from '../format';
import type { FlowState } from '../purchaseFlow';
import type { StoreOffer } from '../playStore';
import type { Entitlement, PlanId, PlansResponse } from '../types';
import { PremiumStatus } from './PremiumStatus';

export interface PaywallProps {
  plans: PlansResponse;
  entitlement: Entitlement;
  premium: boolean;
  cached: boolean;
  flow: FlowState;
  selected: PlanId;
  onSelect: (id: PlanId) => void;
  onRestore: () => void;
  /** Opens Play's subscription page; absent where Play isn't available (web, Expo Go). */
  onManage?: () => void;
}

const offersOf = (flow: FlowState): StoreOffer[] => ('offers' in flow ? flow.offers : []);

/** True when Play can sell right now (offers loaded and nothing in progress). */
export const canBuy = (flow: FlowState) =>
  (flow.kind === 'ready' || flow.kind === 'error' || flow.kind === 'success') && offersOf(flow).length > 0;

/**
 * The paywall body. Honest about what Premium includes today (no ads) and later (AI features); everything that is
 * free stays free. Prices come from Google Play when it can sell (localized), otherwise from the server.
 */
export function Paywall(props: PaywallProps) {
  const { t, i18n } = useTranslation('billing');
  const { colors, radius } = useTheme();
  const { plans, entitlement, premium, cached, flow, selected } = props;
  const lang = i18n.language;
  const sorted = sortPlans(plans);
  const offers = offersOf(flow);
  const benefits = splitBenefits(plans.benefits);
  const purchasable =
    canBuy(flow) || flow.kind === 'purchasing' || flow.kind === 'verifying' || flow.kind === 'pending';
  const busy = flow.kind === 'purchasing' || flow.kind === 'verifying' || flow.kind === 'connecting';

  return (
    <View style={styles.stack}>
      <View style={styles.hero}>
        <Text variant="overline" color="accent">
          {t('overline')}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {premium ? t('headlinePremium') : t('headline')}
        </Text>
        <Text color="textMuted">{t('intro')}</Text>
      </View>

      {premium ? <PremiumStatus entitlement={entitlement} cached={cached} onManage={props.onManage} /> : null}
      {!premium && entitlement.status === 'on_hold' ? <Notice tone="warning">{t('status.onHold')}</Notice> : null}

      <Card>
        <Text variant="heading">{t('included.title')}</Text>
        <View style={styles.list}>
          {benefits.now.length ? (
            <Text variant="overline" color="accent">
              {t('included.now')}
            </Text>
          ) : null}
          {benefits.now.map((b) => (
            <Feature key={b.key} icon={iconFor(b.key)} text={localized(b, lang)} />
          ))}
          {benefits.later.length ? (
            <Text variant="overline" color="textMuted" style={styles.later}>
              {t('included.later')}
            </Text>
          ) : null}
          {benefits.later.map((b) => (
            <Feature key={b.key} icon={iconFor(b.key)} text={localized(b, lang)} muted />
          ))}
        </View>
        <Divider accent />
        <Text variant="label">{t('included.free')}</Text>
        <Text variant="caption" color="textMuted">
          {t('included.freeBody')}
        </Text>
      </Card>

      {!premium ? (
        <View style={styles.stack} accessibilityRole="radiogroup" accessibilityLabel={t('plans.title')}>
          <Text variant="heading">{t('plans.title')}</Text>
          {sorted.map((plan) => {
            const offer = offers.find((o) => o.planId === plan.id);
            const price = offer?.displayPrice ?? formatPaise(plan.amountPaise, lang, plan.currency);
            const isSelected = plan.id === selected;
            const monthly = plan.period === 'monthly';
            const saving = plan.savingsPercent;
            return (
              <Pressable
                key={plan.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected, checked: isSelected }}
                accessibilityLabel={`${t(monthly ? 'plans.monthly' : 'plans.yearly')}, ${price}`}
                onPress={() => props.onSelect(plan.id)}
                style={[
                  styles.plan,
                  {
                    borderRadius: radius.lg,
                    borderColor: isSelected ? colors.primary : colors.border,
                    backgroundColor: isSelected ? colors.primarySoft : colors.surface,
                  },
                ]}
              >
                <Ionicons
                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={isSelected ? colors.primary : colors.textMuted}
                />
                <View style={styles.flex}>
                  <Text variant="label">{t(monthly ? 'plans.monthly' : 'plans.yearly')}</Text>
                  <Text variant="heading">{t(monthly ? 'plans.perMonth' : 'plans.perYear', { price })}</Text>
                  {!monthly && saving > 0 ? (
                    <Text variant="caption" color="textMuted">
                      {t('plans.saving', {
                        percent: saving,
                        perMonth: formatPaise(plan.perMonthPaise, lang, plan.currency),
                      })}
                    </Text>
                  ) : null}
                </View>
                {!monthly && saving > 0 ? <Pill tone="accent" label={`−${saving}%`} /> : null}
              </Pressable>
            );
          })}
          <Text variant="caption" color="textMuted">
            {localized(plans.taxNote, lang)}
          </Text>
        </View>
      ) : null}

      {/* A premium user needs no "coming soon"; purchase results still show (e.g. right after buying). */}
      {premium && flow.kind === 'unavailable' ? null : <FlowNotice flow={flow} />}

      {purchasable ? (
        <View style={styles.stack}>
          <Button
            title={flow.kind === 'verifying' ? t('restoring') : t('restore')}
            variant="ghost"
            disabled={busy}
            onPress={props.onRestore}
          />
          <Text variant="caption" color="textMuted">
            {t('fineprint')}
          </Text>
          <Pressable accessibilityRole="link" onPress={() => router.push('/settings/legal/terms')} hitSlop={8}>
            <Text variant="caption" color="primary">
              {t('terms')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const BENEFIT_ICONS: Record<string, IconName> = {
  ad_free: 'ban-outline',
  support_development: 'heart-outline',
  ai_coach: 'chatbubbles-outline',
  ai_plans: 'restaurant-outline',
  weekly_ai_analysis: 'analytics-outline',
};
const iconFor = (key: string): IconName => BENEFIT_ICONS[key] ?? 'checkmark-circle-outline';

function Feature({
  icon,
  text,
  muted,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  text: string;
  muted?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.feature}>
      <Ionicons name={icon} size={20} color={muted ? colors.textMuted : colors.primary} />
      <Text style={styles.flex} color={muted ? 'textMuted' : 'text'}>
        {text}
      </Text>
    </View>
  );
}

function FlowNotice({ flow }: { flow: FlowState }) {
  const { t } = useTranslation('billing');
  switch (flow.kind) {
    case 'unavailable':
      return (
        <Notice tone="info" title={t('unavailable.title')}>
          {flow.reason === 'expo-go'
            ? t('unavailable.expoGo')
            : flow.reason === 'store_unavailable'
              ? t('unavailable.storeUnavailable')
              : t('unavailable.body')}
        </Notice>
      );
    case 'pending':
      return <Notice tone="info">{t('result.pending')}</Notice>;
    case 'success':
      return <Notice tone="success">{t(flow.restored ? 'result.restored' : 'result.success')}</Notice>;
    case 'error':
      return <Notice tone="danger">{t(`result.${flow.error}`)}</Notice>;
    case 'ready':
      return flow.notice === 'nothing_to_restore' ? <Notice tone="info">{t('result.nothingToRestore')}</Notice> : null;
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  hero: { gap: 6 },
  list: { gap: 10, marginVertical: 12 },
  later: { marginTop: 6 },
  feature: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1.5, minHeight: 72 },
  flex: { flex: 1 },
});
