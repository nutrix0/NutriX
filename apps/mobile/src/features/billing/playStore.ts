/**
 * A thin, testable facade over expo-iap (Google Play Billing Library 9 through OpenIAP). The purchase flow in
 * ./purchaseFlow.ts only talks to this interface, so its logic is unit-tested with a fake store.
 */
import Constants from 'expo-constants';
import type { ExpoIapModule } from './native/modules';
import type { Plan } from './types';

export interface StoreOffer {
  planId: Plan['id'];
  productId: string;
  basePlanId: string;
  offerToken: string;
  /** Play's localized price for the user's country, e.g. "₹29.00". */
  displayPrice: string;
}

export interface StorePurchase {
  productId: string;
  purchaseToken: string;
  state: 'purchased' | 'pending' | 'unknown';
  acknowledged: boolean;
  basePlanId: string | null;
  /** The library's own purchase object, handed back to `finish`. */
  raw: unknown;
}

export type StoreErrorKind = 'cancelled' | 'already_owned' | 'network' | 'unavailable' | 'pending' | 'unknown';

export interface StoreAdapter {
  connect(): Promise<boolean>;
  disconnect(): Promise<void>;
  /** Base-plan offers for the plans Play sells (plans the server marks unavailable on Play are skipped). */
  fetchOffers(plans: readonly Plan[]): Promise<StoreOffer[]>;
  /** Opens Play's purchase sheet; the outcome arrives through `listen`. */
  buy(offer: StoreOffer, accountId: string | null): Promise<void>;
  /** Acknowledges the purchase with Play (call only after the server verified it). */
  finish(purchase: StorePurchase): Promise<void>;
  /** Purchases Play still holds for this Google account (active subscriptions, unfinished or pending). */
  available(): Promise<StorePurchase[]>;
  listen(onPurchase: (p: StorePurchase) => void, onError: (kind: StoreErrorKind) => void): () => void;
  /** Play's "Manage subscription" page for this app. */
  manage(productId: string | null): Promise<void>;
}

export const ANDROID_PACKAGE = Constants.expoConfig?.android?.package ?? 'in.nutrix.app';

/** Maps the library's error codes to what the user can do about them. */
export function storeErrorKind(err: unknown, mod?: Pick<ExpoIapModule, 'isUserCancelledError'>): StoreErrorKind {
  if (mod?.isUserCancelledError(err)) return 'cancelled';
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
  switch (code) {
    case 'user-cancelled':
      return 'cancelled';
    case 'already-owned':
      return 'already_owned';
    case 'network-error':
    case 'service-timeout':
    case 'service-disconnected':
    case 'connection-closed':
      return 'network';
    case 'billing-unavailable':
    case 'iap-not-available':
    case 'feature-not-supported':
    case 'item-unavailable':
    case 'sku-not-found':
      return 'unavailable';
    case 'pending':
    case 'deferred-payment':
      return 'pending';
    default:
      return 'unknown';
  }
}

type RawOffer = {
  basePlanIdAndroid?: string | null;
  offerTokenAndroid?: string | null;
  displayPrice: string;
  offerTagsAndroid?: string[] | null;
  pricingPhasesAndroid?: { pricingPhaseList: unknown[] } | null;
};
type RawPurchase = {
  productId: string;
  purchaseToken?: string | null;
  purchaseState: string;
  isAcknowledgedAndroid?: boolean | null;
  currentPlanId?: string | null;
};

/** The base-plan offer (no intro or promo phases) of `basePlanId`, if Play returned one. */
export function pickBaseOffer(offers: readonly RawOffer[], basePlanId: string): RawOffer | undefined {
  const matching = offers.filter((o) => o.basePlanIdAndroid === basePlanId && o.offerTokenAndroid);
  return (
    matching.find((o) => (o.pricingPhasesAndroid?.pricingPhaseList.length ?? 1) === 1 && !o.offerTagsAndroid?.length) ??
    matching[0]
  );
}

export function toStorePurchase(p: RawPurchase): StorePurchase | null {
  if (!p.purchaseToken) return null;
  const state = p.purchaseState === 'purchased' || p.purchaseState === 'pending' ? p.purchaseState : 'unknown';
  return {
    productId: p.productId,
    purchaseToken: p.purchaseToken,
    state,
    acknowledged: p.isAcknowledgedAndroid ?? false,
    basePlanId: p.currentPlanId ?? null,
    raw: p,
  };
}

export function createExpoIapAdapter(mod: ExpoIapModule): StoreAdapter {
  return {
    async connect() {
      try {
        return await mod.initConnection();
      } catch {
        return false;
      }
    },
    async disconnect() {
      try {
        await mod.endConnection();
      } catch {
        // already closed
      }
    },
    async fetchOffers(plans) {
      const withPlay = plans.filter((p) => p.providers.play.available);
      if (!withPlay.length) return [];
      const skus = [...new Set(withPlay.map((p) => p.providers.play.productId))];
      const products = ((await mod.fetchProducts({ skus, type: 'subs' })) ?? []) as {
        id: string;
        platform?: string;
        subscriptionOffers?: RawOffer[] | null;
      }[];
      const out: StoreOffer[] = [];
      for (const plan of withPlay) {
        const { productId, basePlanId } = plan.providers.play;
        const product = products.find((p) => p.id === productId);
        const offer = product && pickBaseOffer(product.subscriptionOffers ?? [], basePlanId);
        if (!offer?.offerTokenAndroid) continue;
        out.push({
          planId: plan.id,
          productId,
          basePlanId,
          offerToken: offer.offerTokenAndroid,
          displayPrice: offer.displayPrice,
        });
      }
      return out;
    },
    async buy(offer, accountId) {
      await mod.requestPurchase({
        type: 'subs',
        request: {
          google: {
            skus: [offer.productId],
            subscriptionOffers: [{ sku: offer.productId, offerToken: offer.offerToken }],
            obfuscatedAccountId: accountId,
          },
        },
      });
    },
    async finish(purchase) {
      await mod.finishTransaction({
        purchase: purchase.raw as Parameters<ExpoIapModule['finishTransaction']>[0]['purchase'],
        isConsumable: false,
      });
    },
    async available() {
      const list = (await mod.getAvailablePurchases()) as unknown as RawPurchase[];
      return list.map(toStorePurchase).filter((p): p is StorePurchase => p !== null);
    },
    listen(onPurchase, onError) {
      const a = mod.purchaseUpdatedListener((p) => {
        const purchase = toStorePurchase(p as unknown as RawPurchase);
        if (purchase) onPurchase(purchase);
      });
      const b = mod.purchaseErrorListener((e) => onError(storeErrorKind(e, mod)));
      return () => {
        a.remove();
        b.remove();
      };
    },
    async manage(productId) {
      await mod.deepLinkToSubscriptions({ packageNameAndroid: ANDROID_PACKAGE, skuAndroid: productId });
    },
  };
}
