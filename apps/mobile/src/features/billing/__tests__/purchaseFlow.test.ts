import { ApiError, type Problem } from '@nutrix/api';
import { PurchaseFlow, type FlowState, type PurchaseFlowDeps } from '../purchaseFlow';
import type { StoreAdapter, StoreErrorKind, StoreOffer, StorePurchase } from '../playStore';
import type { Entitlement } from '../types';
import { plansResponse, premiumEntitlement } from './fixtures';

jest.mock('@/api/client', () => ({ api: {} }));

const plans = plansResponse().plans;
const offers: StoreOffer[] = [
  {
    planId: 'premium_monthly',
    productId: 'premium',
    basePlanId: 'monthly',
    offerToken: 'tok-m',
    displayPrice: '₹29.00',
  },
  {
    planId: 'premium_yearly',
    productId: 'premium',
    basePlanId: 'yearly',
    offerToken: 'tok-y',
    displayPrice: '₹249.00',
  },
];
const premium: Entitlement = premiumEntitlement();

const purchase = (over: Partial<StorePurchase> = {}): StorePurchase => ({
  productId: 'nutrix_premium',
  purchaseToken: 'pt-1',
  state: 'purchased',
  acknowledged: false,
  basePlanId: 'yearly',
  raw: { id: 'raw' },
  ...over,
});

function fakeStore(opts: { connect?: boolean; offers?: StoreOffer[]; available?: StorePurchase[] } = {}) {
  let onPurchase: (p: StorePurchase) => void = () => {};
  let onError: (k: StoreErrorKind) => void = () => {};
  const store = {
    connect: jest.fn(async () => opts.connect ?? true),
    disconnect: jest.fn(async () => {}),
    fetchOffers: jest.fn(async () => opts.offers ?? offers),
    buy: jest.fn(async () => {}),
    finish: jest.fn(async () => {}),
    available: jest.fn(async () => opts.available ?? []),
    listen: jest.fn((p, e) => {
      onPurchase = p;
      onError = e;
      return () => {};
    }),
    manage: jest.fn(async () => {}),
  } as unknown as jest.Mocked<StoreAdapter>;
  return { store, emit: (p: StorePurchase) => onPurchase(p), fail: (k: StoreErrorKind) => onError(k) };
}

function makeFlow(over: Partial<PurchaseFlowDeps> = {}) {
  const verify = jest.fn(async () => premium);
  const onEntitlement = jest.fn();
  const flow = new PurchaseFlow({
    runtime: 'native',
    store: null,
    plans,
    accountId: 'acct-hash',
    verify,
    onEntitlement,
    ...over,
  });
  const states: FlowState['kind'][] = [];
  flow.subscribe((s) => states.push(s.kind));
  return { flow, verify, onEntitlement, states };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('PurchaseFlow: availability', () => {
  it.each([
    ['web', 'web'],
    ['expo-go', 'expo-go'],
    ['unsupported', 'unsupported'],
  ] as const)('is unavailable on %s without touching the store', async (runtime, reason) => {
    const { store } = fakeStore();
    const { flow } = makeFlow({ runtime, store });
    await flow.start();
    expect(flow.current).toEqual({ kind: 'unavailable', reason });
    expect(store.connect).not.toHaveBeenCalled();
  });

  it('is "coming soon" until the server can verify Play purchases', async () => {
    const { store } = fakeStore();
    const { flow } = makeFlow({ store, plans: plansResponse(false).plans });
    await flow.start();
    expect(flow.current).toEqual({ kind: 'unavailable', reason: 'not_configured' });
    expect(store.connect).not.toHaveBeenCalled();
  });

  it('is "coming soon" when Play has none of the products yet', async () => {
    const { store } = fakeStore({ offers: [] });
    const { flow } = makeFlow({ store });
    await flow.start();
    expect(flow.current).toEqual({ kind: 'unavailable', reason: 'not_configured' });
  });

  it('reports Play as unavailable when the connection fails', async () => {
    const { store } = fakeStore({ connect: false });
    const { flow } = makeFlow({ store });
    await flow.start();
    expect(flow.current).toEqual({ kind: 'unavailable', reason: 'store_unavailable' });
  });

  it('loads the offers and is ready to sell', async () => {
    const { store } = fakeStore();
    const { flow, states } = makeFlow({ store });
    await flow.start();
    expect(states).toEqual(['connecting', 'ready']);
    expect(flow.current).toEqual({ kind: 'ready', offers });
  });
});

describe('PurchaseFlow: buying', () => {
  it('buys with the opaque account id, verifies on the server, then finishes', async () => {
    const { store, emit } = fakeStore();
    const { flow, verify, onEntitlement } = makeFlow({ store });
    await flow.start();
    await flow.buy('premium_yearly');
    expect(store.buy).toHaveBeenCalledWith(offers[1], 'acct-hash');
    expect(flow.current.kind).toBe('purchasing');

    emit(purchase());
    await flush();
    expect(verify).toHaveBeenCalledWith({ productId: 'nutrix_premium', purchaseToken: 'pt-1' });
    expect(store.finish).toHaveBeenCalledTimes(1);
    expect(verify.mock.invocationCallOrder[0]!).toBeLessThan(store.finish.mock.invocationCallOrder[0]!);
    expect(onEntitlement).toHaveBeenCalledWith(premium);
    expect(flow.current).toMatchObject({ kind: 'success', restored: false });
  });

  it('never finishes a purchase the server did not confirm (offline: retried later)', async () => {
    const { store, emit } = fakeStore();
    const verify = jest.fn(async () => {
      throw new ApiError(0, null, 'offline');
    });
    const { flow } = makeFlow({ store, verify });
    await flow.start();
    emit(purchase());
    await flush();
    expect(store.finish).not.toHaveBeenCalled();
    expect(flow.current).toMatchObject({ kind: 'error', error: 'network' });
  });

  it('shows a verification error when the server rejects the token', async () => {
    const { store, emit } = fakeStore();
    const verify = jest.fn(async () => {
      throw new ApiError(409, null, 'belongs to another account');
    });
    const { flow } = makeFlow({ store, verify });
    await flow.start();
    emit(purchase());
    await flush();
    expect(store.finish).not.toHaveBeenCalled();
    expect(flow.current).toMatchObject({ kind: 'error', error: 'verify' });
  });

  it.each([
    ['ALREADY_SUBSCRIBED', 409, 'already_subscribed'],
    ['PURCHASE_IN_USE', 409, 'in_use'],
    ['INVALID_SIGNATURE', 400, 'verify'],
    ['PAYMENT_PROVIDER_ERROR', 502, 'network'],
  ] as const)('maps the server error %s', async (code, status, error) => {
    const { store, emit } = fakeStore();
    const verify = jest.fn(async () => {
      throw new ApiError(status, { code, title: code, status, type: 'about:blank' } as unknown as Problem);
    });
    const { flow } = makeFlow({ store, verify });
    await flow.start();
    emit(purchase());
    await flush();
    expect(store.finish).not.toHaveBeenCalled();
    expect(flow.current).toMatchObject({ kind: 'error', error });
  });

  it('treats 503 from the server as "coming soon", not as an error', async () => {
    const { store, emit } = fakeStore();
    const verify = jest.fn(async () => {
      throw new ApiError(503, null, 'Play not configured');
    });
    const { flow } = makeFlow({ store, verify });
    await flow.start();
    emit(purchase());
    await flush();
    expect(flow.current).toEqual({ kind: 'unavailable', reason: 'not_configured' });
  });

  it('shows pending payments and verifies once Play completes them', async () => {
    const { store, emit } = fakeStore();
    const { flow, verify } = makeFlow({ store });
    await flow.start();
    emit(purchase({ state: 'pending' }));
    await flush();
    expect(flow.current.kind).toBe('pending');
    expect(verify).not.toHaveBeenCalled();
    emit(purchase());
    await flush();
    expect(flow.current.kind).toBe('success');
  });

  it('verifies a purchase event only once even if Play repeats it', async () => {
    const { store, emit } = fakeStore();
    let release: () => void = () => {};
    const verify = jest.fn(() => new Promise<Entitlement>((r) => (release = () => r(premium))));
    const { flow } = makeFlow({ store, verify });
    await flow.start();
    emit(purchase());
    emit(purchase());
    release();
    await flush();
    expect(verify).toHaveBeenCalledTimes(1);
    expect(store.finish).toHaveBeenCalledTimes(1);
  });

  it('does not acknowledge again a purchase Play already acknowledged', async () => {
    const { store, emit } = fakeStore();
    const { flow } = makeFlow({ store });
    await flow.start();
    emit(purchase({ acknowledged: true }));
    await flush();
    expect(store.finish).not.toHaveBeenCalled();
    expect(flow.current.kind).toBe('success');
  });

  it('goes back to the plans when the user closes the Play sheet', async () => {
    const { store, fail } = fakeStore();
    const { flow } = makeFlow({ store });
    await flow.start();
    await flow.buy('premium_monthly');
    fail('cancelled');
    expect(flow.current).toEqual({ kind: 'ready', offers });
  });

  it.each([
    ['network', { kind: 'error', error: 'network' }],
    ['unknown', { kind: 'error', error: 'store' }],
    ['unavailable', { kind: 'unavailable', reason: 'store_unavailable' }],
    ['pending', { kind: 'pending' }],
  ] as const)('maps a "%s" store error', async (kind, expected) => {
    const { store, fail } = fakeStore();
    const { flow } = makeFlow({ store });
    await flow.start();
    fail(kind);
    expect(flow.current).toMatchObject(expected);
  });

  it('ignores a second tap while a purchase is in progress', async () => {
    const { store } = fakeStore();
    const { flow } = makeFlow({ store });
    await flow.start();
    await flow.buy('premium_monthly');
    await flow.buy('premium_monthly');
    expect(store.buy).toHaveBeenCalledTimes(1);
  });
});

describe('PurchaseFlow: restore and recovery', () => {
  it('restores what Play holds for this Google account', async () => {
    const { store } = fakeStore();
    const { flow, verify } = makeFlow({ store });
    await flow.start();
    store.available.mockResolvedValueOnce([
      purchase({ acknowledged: true }),
      purchase({ purchaseToken: 'p2', state: 'pending' }),
    ]);
    await flow.restore();
    expect(verify).toHaveBeenCalledTimes(1);
    expect(store.finish).not.toHaveBeenCalled();
    expect(flow.current).toMatchObject({ kind: 'success', restored: true });
  });

  it('says so when there is nothing to restore', async () => {
    const { store } = fakeStore();
    const { flow } = makeFlow({ store });
    await flow.start();
    await flow.restore();
    expect(flow.current).toEqual({ kind: 'ready', offers, notice: 'nothing_to_restore' });
  });

  it('restores when Play says the subscription is already owned', async () => {
    const { store, fail } = fakeStore();
    const { flow, verify } = makeFlow({ store });
    await flow.start();
    store.available.mockResolvedValueOnce([purchase({ acknowledged: true })]);
    fail('already_owned');
    await flush();
    expect(verify).toHaveBeenCalledTimes(1);
    expect(flow.current.kind).toBe('success');
  });

  it('quietly finishes a purchase interrupted before the server confirmed it', async () => {
    const { store } = fakeStore({ available: [purchase(), purchase({ purchaseToken: 'done', acknowledged: true })] });
    const { flow, verify } = makeFlow({ store });
    await flow.start();
    expect(verify).toHaveBeenCalledTimes(1);
    expect(store.finish).toHaveBeenCalledTimes(1);
    expect(flow.current).toMatchObject({ kind: 'success', restored: true });
  });

  it('stops listening and disconnects on stop, and can start again', async () => {
    const { store } = fakeStore();
    const { flow } = makeFlow({ store });
    await flow.start();
    await flow.stop();
    expect(store.disconnect).toHaveBeenCalled();
    await flow.start();
    expect(flow.current.kind).toBe('ready');
  });
});
