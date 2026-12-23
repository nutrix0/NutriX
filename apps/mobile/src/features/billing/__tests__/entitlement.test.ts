import { ApiError } from '@nutrix/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAdFree, isPremium, loadCachedEntitlement, OFFLINE_LEEWAY_MS, resolveEntitlement } from '../entitlement';
import { entitlementFromMe, FREE_ENTITLEMENT, looksLikeEntitlement, type Entitlement } from '../types';
import { premiumEntitlement } from './fixtures';

jest.mock('@/api/client', () => ({ api: {} }));
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ state: { status: 'signedOut', user: null } }) }));
const mockFetch = jest.fn<Promise<Entitlement>, []>();
jest.mock('../api', () => ({ fetchEntitlement: () => mockFetch() }));

const active: Entitlement = premiumEntitlement({
  source: 'razorpay',
  currentPeriodEnd: '2027-01-10T00:00:00.000Z',
});

beforeEach(async () => {
  mockFetch.mockReset();
  await AsyncStorage.clear();
});

describe('isPremium', () => {
  it('trusts the server for fresh answers', () => {
    expect(isPremium(active)).toBe(true);
    expect(isPremium({ ...active, status: 'grace' })).toBe(true);
    expect(isPremium({ ...active, status: 'cancelled' })).toBe(true);
    expect(isPremium(FREE_ENTITLEMENT)).toBe(false);
  });

  it.each(['on_hold', 'paused', 'expired'] as const)('is not premium when %s', (status) => {
    expect(isPremium({ ...active, status })).toBe(false);
  });

  it('stops trusting a cached answer once the period (plus leeway) is over', () => {
    const end = Date.parse(active.currentPeriodEnd!);
    expect(isPremium(active, { cached: true, now: new Date(end + OFFLINE_LEEWAY_MS - 1) })).toBe(true);
    expect(isPremium(active, { cached: true, now: new Date(end + OFFLINE_LEEWAY_MS + 1) })).toBe(false);
  });

  it('uses the grace date when payment is being retried', () => {
    const ent = { ...active, status: 'grace' as const, graceUntil: '2027-02-01T00:00:00.000Z' };
    expect(isPremium(ent, { cached: true, now: new Date('2027-01-20T00:00:00.000Z') })).toBe(true);
  });

  it('is ad-free for premium or for a free account the server marks ad-free', () => {
    expect(isAdFree(active)).toBe(true);
    expect(isAdFree({ ...FREE_ENTITLEMENT, features: { ...FREE_ENTITLEMENT.features, adFree: true } })).toBe(true);
    expect(isAdFree(FREE_ENTITLEMENT)).toBe(false);
  });

  it('shows ads again once a cached premium answer has run out', () => {
    const late = new Date(Date.parse(active.currentPeriodEnd!) + OFFLINE_LEEWAY_MS + 1);
    expect(isAdFree(active, { cached: true, now: late })).toBe(false);
  });
});

describe('resolveEntitlement', () => {
  it('fetches and caches per account', async () => {
    mockFetch.mockResolvedValueOnce(active);
    await expect(resolveEntitlement('u1')).resolves.toEqual({ entitlement: active, cached: false });
    expect((await loadCachedEntitlement('u1'))?.entitlement).toEqual(active);
    expect(await loadCachedEntitlement('u2')).toBeNull();
  });

  it('falls back to the cache when offline', async () => {
    mockFetch.mockResolvedValueOnce(active);
    await resolveEntitlement('u1');
    mockFetch.mockRejectedValueOnce(new ApiError(0, null, 'offline'));
    await expect(resolveEntitlement('u1')).resolves.toEqual({ entitlement: active, cached: true });
  });

  it('uses the summary from GET /me when offline with nothing cached', async () => {
    mockFetch.mockRejectedValueOnce(new ApiError(0, null, 'offline'));
    const me = {
      tier: 'premium' as const,
      status: 'active' as const,
      planId: 'premium_monthly' as const,
      currentPeriodEnd: '2027-01-10T00:00:00.000Z',
      cancelAtPeriodEnd: false,
    };
    const res = await resolveEntitlement('u1', me);
    expect(res.cached).toBe(true);
    expect(res.entitlement).toMatchObject({ tier: 'premium', planId: 'premium_monthly', features: { adFree: true } });
  });

  it('is free when offline with nothing cached', async () => {
    mockFetch.mockRejectedValueOnce(new ApiError(503, null, 'down'));
    await expect(resolveEntitlement('u1')).resolves.toEqual({ entitlement: FREE_ENTITLEMENT, cached: true });
  });

  it('surfaces client errors instead of hiding them', async () => {
    mockFetch.mockRejectedValueOnce(new ApiError(401, null, 'signed out'));
    await expect(resolveEntitlement('u1')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('cache and Me helpers', () => {
  it('ignores cached data in an old or unknown shape', async () => {
    await AsyncStorage.setItem(
      'nutrix.entitlement.u1',
      JSON.stringify({ entitlement: { tier: 'premium', adsFree: true } }),
    );
    expect(await loadCachedEntitlement('u1')).toBeNull();
    expect(looksLikeEntitlement(active)).toBe(true);
  });

  it('builds a free-tier entitlement from a free Me summary', () => {
    expect(entitlementFromMe(undefined)).toBeNull();
    const free = entitlementFromMe({
      tier: 'free',
      status: null,
      planId: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    });
    expect(free?.features.adFree).toBe(false);
  });
});
