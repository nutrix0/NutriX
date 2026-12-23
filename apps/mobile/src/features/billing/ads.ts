/**
 * When an ad may appear. Ads are for free users of the Android app only, on the few screens the server allows
 * (Today, Progress and Diet lists), after the consent step, and within frequency caps. They never appear for
 * premium users, before the entitlement is known, or on workout, onboarding, health, coach or privacy screens —
 * even if the server config listed them.
 */
import { AppState } from 'react-native';
import type { StoreRuntime } from './runtime';
import { AD_PLACEMENTS, NO_AD_SCREENS, type AdScreen, type AdsConfig } from './types';

export interface AdsConsentState {
  /** UMP says ads may be requested (consent obtained or not required in the user's region). */
  canRequestAds: boolean;
  /** The user allowed personalised ads; otherwise only non-personalised ads are requested. */
  personalised: boolean;
}

export type AdBlockReason =
  | 'runtime'
  | 'unknown_entitlement'
  | 'ad_free'
  | 'disabled'
  | 'screen_not_allowed'
  | 'consent_pending'
  | 'no_consent'
  | 'no_unit';

export type AdDecision =
  { show: true; unitId: string; nonPersonalized: boolean } | { show: false; reason: AdBlockReason };

export interface AdDecisionInput {
  screen: string;
  runtime: StoreRuntime;
  entitlementKnown: boolean;
  adFree: boolean;
  config: AdsConfig | undefined;
  /** null while the consent step hasn't finished. */
  consent: AdsConsentState | null;
  /** The user turned on "Personalised ads" in NutriX's own privacy choices (both are needed). */
  appAllowsPersonalised: boolean;
  /** Google's test banner unit, used in test mode and when the server sends no unit id. */
  testBannerUnit: string;
  /** Your banner unit from the build env, if any (overridden by the server's). */
  envBannerUnit?: string;
}

const isAdScreen = (s: string): s is AdScreen => Object.hasOwn(AD_PLACEMENTS, s);

export function adDecision(input: AdDecisionInput): AdDecision {
  if (input.runtime !== 'native') return { show: false, reason: 'runtime' };
  if (!input.entitlementKnown) return { show: false, reason: 'unknown_entitlement' };
  if (input.adFree) return { show: false, reason: 'ad_free' };
  const config = input.config;
  if (!config?.enabled) return { show: false, reason: 'disabled' };
  const blocked =
    !isAdScreen(input.screen) ||
    (NO_AD_SCREENS as readonly string[]).includes(input.screen) ||
    config.blockedScreens.includes(input.screen);
  const placement = isAdScreen(input.screen) ? config.placements[AD_PLACEMENTS[input.screen]] : undefined;
  if (blocked || !placement?.enabled) return { show: false, reason: 'screen_not_allowed' };
  if (!input.consent) return { show: false, reason: 'consent_pending' };
  if (!input.consent.canRequestAds) return { show: false, reason: 'no_consent' };
  // Every placement is an adaptive banner for now: native ads need their own designed layout first.
  // In test mode only Google's test unit is used, so a test build can never serve (or bill) real ads.
  const unitId = config.testMode
    ? input.testBannerUnit
    : (placement.unitId ?? input.envBannerUnit ?? input.testBannerUnit);
  if (!unitId) return { show: false, reason: 'no_unit' };
  const personalised = !config.nonPersonalizedOnly && input.consent.personalised && input.appAllowsPersonalised;
  return { show: true, unitId, nonPersonalized: !personalised };
}

export type Ticket = 'granted' | 'denied';

/**
 * Frequency caps from the server: at most `maxPerScreen` ads on one screen at a time, and a screen asks for a new
 * ad at most every `minRefreshSeconds` (coming back sooner shows none rather than another request). Each slot
 * asks for a ticket once and keeps the answer while it is on screen. Everything resets when the app goes to the
 * background.
 */
export class AdSession {
  private live = new Map<string, Set<string>>(); // screen -> granted slots on screen
  private lastAt = new Map<string, number>(); // screen -> last granted request
  private tickets = new Map<string, Ticket>();
  private listeners = new Set<() => void>();

  request(screen: string, slotId: string, now: number, frequency: AdsConfig['frequency']): Ticket {
    const existing = this.tickets.get(slotId);
    if (existing) return existing;
    const live = this.live.get(screen) ?? new Set<string>();
    const last = this.lastAt.get(screen);
    const tooSoon = last !== undefined && now - last < frequency.minRefreshSeconds * 1000;
    const ticket: Ticket = live.size >= frequency.maxPerScreen || tooSoon ? 'denied' : 'granted';
    if (ticket === 'granted') {
      live.add(slotId);
      this.live.set(screen, live);
      this.lastAt.set(screen, now);
    }
    this.tickets.set(slotId, ticket);
    this.emit();
    return ticket;
  }

  ticket(slotId: string): Ticket | undefined {
    return this.tickets.get(slotId);
  }

  /** The slot left the screen; a later visit asks again. */
  release(slotId: string) {
    for (const set of this.live.values()) set.delete(slotId);
    if (this.tickets.delete(slotId)) this.emit();
  }

  reset() {
    this.live.clear();
    this.lastAt.clear();
    this.tickets.clear();
    this.emit();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const l of this.listeners) l();
  }
}

export const adSession = new AdSession();

let watchingAppState = false;
/** A new session starts when the app comes back from the background. */
export function watchAdSession() {
  if (watchingAppState) return;
  watchingAppState = true;
  AppState.addEventListener('change', (s) => {
    if (s === 'background') adSession.reset();
  });
}
