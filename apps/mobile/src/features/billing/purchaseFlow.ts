/**
 * Google Play purchase flow, independent of React so every path is unit-tested:
 *
 *   connect → offers → buy → Play sheet → purchase event → server verifies → finish (acknowledge) → premium
 *
 * Rules:
 * - A purchase is finished only after the server confirmed it. If verifying fails (offline, server down), the
 *   purchase stays unfinished and is picked up again on the next start or restore. Play refunds purchases that
 *   are never acknowledged within 3 days, so the server also acknowledges on its side.
 * - Pending payments (e.g. a UPI payment still processing) are shown as pending; Play sends the purchase again
 *   once it completes.
 * - A cancelled Play sheet is not an error.
 * - "Already owned" means Play holds a subscription the app doesn't know about: restore it.
 */
import { ApiError, isRetryable } from '@nutrix/api';
import { isPlayUnavailable } from './api';
import {
  storeErrorKind,
  type StoreAdapter,
  type StoreErrorKind,
  type StoreOffer,
  type StorePurchase,
} from './playStore';
import type { StoreRuntime } from './runtime';
import type { Entitlement, Plan, PlanId } from './types';

export type UnavailableReason = 'web' | 'expo-go' | 'unsupported' | 'not_configured' | 'store_unavailable';
/**
 * - network: offline or the store/server couldn't be reached; the purchase is confirmed later.
 * - verify: the server rejected the purchase token.
 * - already_subscribed: this NutriX account already has Premium (e.g. bought on the website).
 * - in_use: the Play subscription belongs to another NutriX account.
 * - store: Play failed.
 */
export type FlowErrorKind = 'network' | 'verify' | 'already_subscribed' | 'in_use' | 'store';

export type FlowState =
  | { kind: 'idle' }
  | { kind: 'unavailable'; reason: UnavailableReason }
  | { kind: 'connecting' }
  | { kind: 'ready'; offers: StoreOffer[]; notice?: 'nothing_to_restore' }
  | { kind: 'purchasing'; offers: StoreOffer[]; planId: PlanId }
  | { kind: 'pending'; offers: StoreOffer[] }
  | { kind: 'verifying'; offers: StoreOffer[] }
  | { kind: 'success'; offers: StoreOffer[]; entitlement: Entitlement; restored: boolean }
  | { kind: 'error'; offers: StoreOffer[]; error: FlowErrorKind };

export interface PurchaseFlowDeps {
  runtime: StoreRuntime;
  store: StoreAdapter | null;
  /** From GET /billing/plans; a plan is sold in the app only when `providers.play.available`. */
  plans: readonly Plan[];
  /** Opaque id passed to Play as obfuscatedAccountId (the entitlement's playAccountId). */
  accountId: string | null;
  verify: (input: { productId: string; purchaseToken: string }) => Promise<Entitlement>;
  onEntitlement: (entitlement: Entitlement) => void;
}

export class PurchaseFlow {
  private state: FlowState = { kind: 'idle' };
  private listeners = new Set<(s: FlowState) => void>();
  private unlisten: (() => void) | null = null;
  private offers: StoreOffer[] = [];
  private verifying = new Set<string>();
  private stopped = false;

  constructor(private readonly deps: PurchaseFlowDeps) {}

  get current(): FlowState {
    return this.state;
  }

  subscribe(listener: (s: FlowState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private set(next: FlowState) {
    if (this.stopped) return;
    this.state = next;
    for (const l of this.listeners) l(next);
  }

  async start(): Promise<void> {
    const { runtime, store, plans } = this.deps;
    this.stopped = false;
    if (runtime !== 'native') return this.set({ kind: 'unavailable', reason: runtime });
    if (!store) return this.set({ kind: 'unavailable', reason: 'store_unavailable' });
    if (!plans.some((p) => p.providers.play.available)) {
      return this.set({ kind: 'unavailable', reason: 'not_configured' });
    }

    this.set({ kind: 'connecting' });
    if (!(await store.connect())) return this.set({ kind: 'unavailable', reason: 'store_unavailable' });
    this.unlisten = store.listen(
      (p) => void this.onPurchase(p, false),
      (k) => this.onError(k),
    );
    try {
      this.offers = await store.fetchOffers(plans);
    } catch {
      return this.set({ kind: 'error', offers: [], error: 'store' });
    }
    if (!this.offers.length) return this.set({ kind: 'unavailable', reason: 'not_configured' });
    this.set({ kind: 'ready', offers: this.offers });
    // Purchases interrupted before the server confirmed them (app killed, offline): finish them now, quietly.
    try {
      const unfinished = (await store.available()).filter((p) => p.state === 'purchased' && !p.acknowledged);
      for (const p of unfinished) await this.onPurchase(p, true);
    } catch {
      // Recovery is best-effort; restore() is always available to the user.
    }
  }

  async buy(planId: PlanId): Promise<void> {
    const offer = this.offers.find((o) => o.planId === planId);
    if (!offer || !this.deps.store) return;
    if (this.state.kind === 'purchasing' || this.state.kind === 'verifying') return;
    this.set({ kind: 'purchasing', offers: this.offers, planId });
    try {
      await this.deps.store.buy(offer, this.deps.accountId);
    } catch (err) {
      // Synchronous rejections (store not ready); the usual outcome arrives through the listeners.
      this.onError(storeErrorKind(err));
    }
  }

  /** "Restore purchases": links every subscription Play holds for this Google account to the signed-in user. */
  async restore(): Promise<void> {
    const store = this.deps.store;
    if (!store) return;
    this.set({ kind: 'verifying', offers: this.offers });
    let purchases: StorePurchase[];
    try {
      purchases = (await store.available()).filter((p) => p.state === 'purchased');
    } catch {
      return this.set({ kind: 'error', offers: this.offers, error: 'store' });
    }
    if (!purchases.length) return this.set({ kind: 'ready', offers: this.offers, notice: 'nothing_to_restore' });
    for (const p of purchases) await this.onPurchase(p, true);
  }

  async manage(productId: string | null): Promise<void> {
    await this.deps.store?.manage(productId);
  }

  /** Back to the plan list after an error or notice. */
  dismiss() {
    if (this.state.kind === 'error' || this.state.kind === 'ready') this.set({ kind: 'ready', offers: this.offers });
  }

  /** Removes the store listeners and closes the connection; `start()` may be called again afterwards. */
  async stop() {
    this.stopped = true;
    this.unlisten?.();
    this.unlisten = null;
    await this.deps.store?.disconnect();
  }

  private async onPurchase(p: StorePurchase, restored: boolean): Promise<void> {
    if (p.state === 'pending') return this.set({ kind: 'pending', offers: this.offers });
    if (p.state !== 'purchased') return;
    if (this.verifying.has(p.purchaseToken)) return;
    this.verifying.add(p.purchaseToken);
    this.set({ kind: 'verifying', offers: this.offers });
    try {
      const entitlement = await this.deps.verify({ productId: p.productId, purchaseToken: p.purchaseToken });
      if (!p.acknowledged) await this.deps.store?.finish(p);
      this.deps.onEntitlement(entitlement);
      this.set({ kind: 'success', offers: this.offers, entitlement, restored });
    } catch (err) {
      if (isPlayUnavailable(err)) this.set({ kind: 'unavailable', reason: 'not_configured' });
      else this.set({ kind: 'error', offers: this.offers, error: verifyErrorKind(err) });
    } finally {
      this.verifying.delete(p.purchaseToken);
    }
  }

  private onError(kind: StoreErrorKind) {
    switch (kind) {
      case 'cancelled':
        return this.set({ kind: 'ready', offers: this.offers });
      case 'already_owned':
        void this.restore();
        return;
      case 'pending':
        return this.set({ kind: 'pending', offers: this.offers });
      case 'network':
        return this.set({ kind: 'error', offers: this.offers, error: 'network' });
      case 'unavailable':
        return this.set({ kind: 'unavailable', reason: 'store_unavailable' });
      default:
        return this.set({ kind: 'error', offers: this.offers, error: 'store' });
    }
  }
}

/** What a failed server verification means for the user (the purchase stays unfinished in every case). */
export function verifyErrorKind(err: unknown): FlowErrorKind {
  if (err instanceof ApiError) {
    if (err.code === 'ALREADY_SUBSCRIBED') return 'already_subscribed';
    if (err.code === 'PURCHASE_IN_USE') return 'in_use';
  }
  // PAYMENT_PROVIDER_ERROR (502: Google couldn't be reached), offline, 429 and other 5xx: try again later.
  return isRetryable(err) ? 'network' : 'verify';
}
