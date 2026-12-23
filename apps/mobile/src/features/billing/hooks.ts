import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { fetchPlans, verifyPlayPurchase } from './api';
import { setEntitlement, useEntitlement } from './entitlement';
import { loadExpoIap } from './native/modules';
import { createExpoIapAdapter } from './playStore';
import { PurchaseFlow, type FlowState } from './purchaseFlow';
import { storeRuntime } from './runtime';
import type { PlansResponse } from './types';

export const plansKey = ['billing', 'plans'] as const;

export function usePlans() {
  return useQuery({ queryKey: plansKey, queryFn: fetchPlans, staleTime: 60 * 60_000 });
}

/**
 * The Play purchase flow for the paywall. It starts once plans and the entitlement are known, and is torn down
 * (listeners removed, store connection closed) when the screen closes.
 */
export function usePurchaseFlow(plans: PlansResponse | undefined) {
  const { userId, entitlement, known } = useEntitlement();
  const [state, setState] = useState<FlowState>({ kind: 'idle' });
  const accountId = entitlement.playAccountId || null;
  const ready = plans !== undefined && known && userId !== null;

  const flow = useMemo(() => {
    if (!ready || !plans || !userId) return null;
    const mod = loadExpoIap();
    return new PurchaseFlow({
      runtime: storeRuntime(),
      store: mod ? createExpoIapAdapter(mod) : null,
      plans: plans.plans,
      accountId,
      verify: verifyPlayPurchase,
      onEntitlement: (e) => setEntitlement(userId, e),
    });
  }, [ready, plans, userId, accountId]);

  useEffect(() => {
    if (!flow) return;
    const off = flow.subscribe(setState);
    void flow.start();
    return () => {
      off();
      void flow.stop();
    };
  }, [flow]);

  return { state: flow ? state : ({ kind: 'idle' } as FlowState), flow };
}
