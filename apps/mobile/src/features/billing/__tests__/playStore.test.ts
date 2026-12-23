import { createExpoIapAdapter, pickBaseOffer, storeErrorKind, toStorePurchase } from '../playStore';
import type { ExpoIapModule } from '../native/modules';
import { plan, plansResponse } from './fixtures';

const plans = plansResponse().plans;

function fakeModule() {
  const removeA = jest.fn();
  const removeB = jest.fn();
  const mod = {
    initConnection: jest.fn(async () => true),
    endConnection: jest.fn(async () => true),
    fetchProducts: jest.fn(async () => [
      {
        id: 'nutrix_premium',
        platform: 'android',
        subscriptionOffers: [
          // A promotional offer with a free-trial phase must not be picked over the base plan.
          {
            basePlanIdAndroid: 'yearly',
            offerTokenAndroid: 'promo',
            displayPrice: '₹0',
            offerTagsAndroid: ['trial'],
            pricingPhasesAndroid: { pricingPhaseList: [{}, {}] },
          },
          {
            basePlanIdAndroid: 'yearly',
            offerTokenAndroid: 'base-y',
            displayPrice: '₹249.00',
            pricingPhasesAndroid: { pricingPhaseList: [{}] },
          },
          { basePlanIdAndroid: 'monthly', offerTokenAndroid: 'base-m', displayPrice: '₹29.00' },
        ],
      },
    ]),
    requestPurchase: jest.fn(async () => null),
    finishTransaction: jest.fn(async () => {}),
    getAvailablePurchases: jest.fn(async () => [
      {
        productId: 'nutrix_premium',
        purchaseToken: 't1',
        purchaseState: 'purchased',
        isAcknowledgedAndroid: true,
        currentPlanId: 'yearly',
      },
      { productId: 'nutrix_premium', purchaseToken: null, purchaseState: 'purchased' },
    ]),
    purchaseUpdatedListener: jest.fn(() => ({ remove: removeA })),
    purchaseErrorListener: jest.fn(() => ({ remove: removeB })),
    deepLinkToSubscriptions: jest.fn(async () => {}),
    isUserCancelledError: jest.fn((e: { code?: string }) => e?.code === 'user-cancelled'),
  };
  return { mod: mod as unknown as ExpoIapModule, raw: mod, removeA, removeB };
}

describe('expo-iap adapter', () => {
  it('fetches the subscription once and picks each base plan offer', async () => {
    const { mod, raw } = fakeModule();
    const offers = await createExpoIapAdapter(mod).fetchOffers(plans);
    expect(raw.fetchProducts).toHaveBeenCalledWith({ skus: ['nutrix_premium'], type: 'subs' });
    expect(offers).toEqual([
      {
        planId: 'premium_monthly',
        productId: 'nutrix_premium',
        basePlanId: 'monthly',
        offerToken: 'base-m',
        displayPrice: '₹29.00',
      },
      {
        planId: 'premium_yearly',
        productId: 'nutrix_premium',
        basePlanId: 'yearly',
        offerToken: 'base-y',
        displayPrice: '₹249.00',
      },
    ]);
  });

  it('skips plans the server does not sell on Play yet', async () => {
    const { mod, raw } = fakeModule();
    const offers = await createExpoIapAdapter(mod).fetchOffers([plan('premium_monthly', false)]);
    expect(offers).toEqual([]);
    expect(raw.fetchProducts).not.toHaveBeenCalled();
  });

  it('buys a subscription offer with the obfuscated account id', async () => {
    const { mod, raw } = fakeModule();
    await createExpoIapAdapter(mod).buy(
      {
        planId: 'premium_yearly',
        productId: 'nutrix_premium',
        basePlanId: 'yearly',
        offerToken: 'base-y',
        displayPrice: '₹249',
      },
      'acct-hash',
    );
    expect(raw.requestPurchase).toHaveBeenCalledWith({
      type: 'subs',
      request: {
        google: {
          skus: ['nutrix_premium'],
          subscriptionOffers: [{ sku: 'nutrix_premium', offerToken: 'base-y' }],
          obfuscatedAccountId: 'acct-hash',
        },
      },
    });
  });

  it('finishes subscriptions as non-consumable', async () => {
    const { mod, raw } = fakeModule();
    const raw1 = { productId: 'premium' };
    await createExpoIapAdapter(mod).finish({
      productId: 'nutrix_premium',
      purchaseToken: 't',
      state: 'purchased',
      acknowledged: false,
      basePlanId: null,
      raw: raw1,
    });
    expect(raw.finishTransaction).toHaveBeenCalledWith({ purchase: raw1, isConsumable: false });
  });

  it('lists available purchases, dropping ones without a token', async () => {
    const { mod } = fakeModule();
    const list = await createExpoIapAdapter(mod).available();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      purchaseToken: 't1',
      state: 'purchased',
      acknowledged: true,
      basePlanId: 'yearly',
    });
  });

  it('removes both listeners', () => {
    const { mod, removeA, removeB } = fakeModule();
    createExpoIapAdapter(mod).listen(jest.fn(), jest.fn())();
    expect(removeA).toHaveBeenCalled();
    expect(removeB).toHaveBeenCalled();
  });

  it('opens Play subscription management for this app', async () => {
    const { mod, raw } = fakeModule();
    await createExpoIapAdapter(mod).manage('nutrix_premium');
    expect(raw.deepLinkToSubscriptions).toHaveBeenCalledWith({
      packageNameAndroid: 'in.nutrix.app',
      skuAndroid: 'nutrix_premium',
    });
  });

  it('reports a failed connection as false instead of throwing', async () => {
    const { mod, raw } = fakeModule();
    raw.initConnection.mockRejectedValueOnce(new Error('no play'));
    await expect(createExpoIapAdapter(mod).connect()).resolves.toBe(false);
  });
});

describe('helpers', () => {
  it('maps store error codes', () => {
    expect(storeErrorKind({ code: 'user-cancelled' })).toBe('cancelled');
    expect(storeErrorKind({ code: 'already-owned' })).toBe('already_owned');
    expect(storeErrorKind({ code: 'service-timeout' })).toBe('network');
    expect(storeErrorKind({ code: 'billing-unavailable' })).toBe('unavailable');
    expect(storeErrorKind({ code: 'deferred-payment' })).toBe('pending');
    expect(storeErrorKind(new Error('?'))).toBe('unknown');
  });

  it('prefers the base plan offer', () => {
    expect(pickBaseOffer([], 'yearly')).toBeUndefined();
    expect(
      pickBaseOffer([{ basePlanIdAndroid: 'yearly', offerTokenAndroid: 'only', displayPrice: '₹' }], 'yearly')
        ?.offerTokenAndroid,
    ).toBe('only');
  });

  it('normalises purchase states', () => {
    expect(toStorePurchase({ productId: 'p', purchaseToken: 't', purchaseState: 'weird' })?.state).toBe('unknown');
    expect(toStorePurchase({ productId: 'p', purchaseToken: 't', purchaseState: 'pending' })?.state).toBe('pending');
  });
});
