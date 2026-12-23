import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ErrorState, Loading, Screen } from '@/components/ui';
import { useEntitlement } from '@/features/billing/entitlement';
import { usePlans, usePurchaseFlow } from '@/features/billing/hooks';
import { Paywall, canBuy } from '@/features/billing/components/Paywall';
import { formatPaise } from '@/features/billing/format';
import { loadExpoIap } from '@/features/billing/native/modules';
import type { PlanId } from '@/features/billing/types';

/** Profile → Premium: what Premium includes, the plans, buying and restoring through Google Play, and status. */
export default function PremiumScreen() {
  const { t, i18n } = useTranslation('billing');
  const plans = usePlans();
  const ent = useEntitlement();
  const { state, flow } = usePurchaseFlow(plans.data);
  const [selected, setSelected] = useState<PlanId>('premium_yearly');

  if (plans.isPending || !ent.known) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('title') }} />
        <Loading />
      </Screen>
    );
  }
  if (plans.isError) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('title') }} />
        <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />
      </Screen>
    );
  }

  const plan = plans.data.plans.find((p) => p.id === selected);
  const offer = 'offers' in state ? state.offers.find((o) => o.planId === selected) : undefined;
  const price = offer?.displayPrice ?? (plan ? formatPaise(plan.amountPaise, i18n.language, plan.currency) : '');
  const showBuy = !ent.premium && canBuy(state) && offer !== undefined;
  const busy = state.kind === 'purchasing' || state.kind === 'verifying';
  const playProductId =
    plans.data.plans.find((p) => p.id === ent.entitlement.planId)?.providers.play.productId ??
    plans.data.plans[0]?.providers.play.productId ??
    null;

  return (
    <Screen
      footer={
        showBuy || busy ? (
          <Button
            title={
              state.kind === 'purchasing'
                ? t('buying')
                : state.kind === 'verifying'
                  ? t('verifying')
                  : t('buy', { price })
            }
            loading={busy}
            disabled={busy}
            onPress={() => void flow?.buy(selected)}
          />
        ) : undefined
      }
    >
      <Stack.Screen options={{ title: t('title') }} />
      <Paywall
        plans={plans.data}
        entitlement={ent.entitlement}
        premium={ent.premium}
        cached={ent.cached}
        flow={state}
        selected={selected}
        onSelect={(id) => {
          setSelected(id);
          flow?.dismiss();
        }}
        onRestore={() => void flow?.restore()}
        onManage={loadExpoIap() ? () => void flow?.manage(playProductId) : undefined}
      />
    </Screen>
  );
}
