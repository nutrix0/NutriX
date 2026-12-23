'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import { checkoutOptions, isCheckoutSuccess, isTestKey, type CheckoutSuccess } from '@/lib/billing';
import type { Locale } from '@/lib/locale';
import styles from './billing.module.css';

const SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
/** Must match the paths given Razorpay's CSP in next.config.ts. */
const CHECKOUT_PATH = '/app/billing/checkout';

interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', cb: (resp: { error?: { description?: string; reason?: string } }) => void): void;
}
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;
declare global {
  interface Window {
    Razorpay?: RazorpayCtor;
  }
}

let scriptPromise: Promise<RazorpayCtor> | null = null;

/** Loads Razorpay's checkout script once (only on the checkout page). */
function loadRazorpay(): Promise<RazorpayCtor> {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  scriptPromise ??= new Promise<RazorpayCtor>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('no Razorpay')));
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error('script failed'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export type StartResult =
  | { ok: true; keyId: string; subscriptionId: string; email: string; name: string | null; description: string }
  | { ok: false; message: string };

export type VerifyResult = { ok: true; state: 'active' | 'pending' } | { ok: false; message: string };

export interface CheckoutLabels {
  pay: string;
  opening: string;
  verifying: string;
  dismissed: string;
  failed: string;
  failedGeneric: string;
  scriptFailed: string;
  tryAgain: string;
  testMode: string;
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'opening' }
  | { kind: 'open' }
  | { kind: 'verifying' }
  | { kind: 'error'; message: string }
  | { kind: 'dismissed' };

/**
 * Opens Razorpay's checkout for a subscription. The server creates the subscription, and after
 * payment the server checks Razorpay's signature: this component never decides that a payment
 * succeeded on its own.
 */
export function Checkout({
  locale,
  start,
  verify,
  successHref,
  description,
  labels,
}: {
  locale: Locale;
  /** Plan name in the page's language, shown in Razorpay's window. */
  description: string;
  start: () => Promise<StartResult>;
  verify: (payment: CheckoutSuccess) => Promise<VerifyResult>;
  successHref: string;
  labels: CheckoutLabels;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  // Retries reuse the subscription created for this visit instead of creating another.
  const started = useRef<Extract<StartResult, { ok: true }> | null>(null);
  const [testMode, setTestMode] = useState(false);

  useEffect(() => {
    // A page's Content Security Policy is fixed when the document loads. Only this page's policy
    // allows Razorpay, so if we arrived by in-app navigation (e.g. right after signing in), load
    // the page afresh once to get it.
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const loadedAt = nav ? new URL(nav.name).pathname : window.location.pathname;
    if (!loadedAt.includes(CHECKOUT_PATH)) {
      window.location.reload();
      return;
    }
    // Warm the script so the payment window opens quickly; failures surface when paying.
    loadRazorpay().catch(() => undefined);
  }, []);

  async function pay() {
    setPhase({ kind: 'opening' });
    let Razorpay: RazorpayCtor;
    try {
      Razorpay = await loadRazorpay();
    } catch {
      setPhase({ kind: 'error', message: labels.scriptFailed });
      return;
    }
    let session = started.current;
    if (!session) {
      const res = await start().catch(() => ({ ok: false as const, message: labels.failedGeneric }));
      if (!res.ok) {
        setPhase({ kind: 'error', message: res.message });
        return;
      }
      session = started.current = res;
      setTestMode(isTestKey(res.keyId));
    }
    const rzp = new Razorpay({
      ...checkoutOptions({
        keyId: session.keyId,
        subscriptionId: session.subscriptionId,
        description: description || session.description,
        email: session.email,
        name: session.name,
        locale,
      }),
      handler: async (resp: unknown) => {
        if (!isCheckoutSuccess(resp)) {
          setPhase({ kind: 'error', message: labels.failedGeneric });
          return;
        }
        setPhase({ kind: 'verifying' });
        const result = await verify({
          razorpay_payment_id: resp.razorpay_payment_id,
          razorpay_subscription_id: resp.razorpay_subscription_id,
          razorpay_signature: resp.razorpay_signature,
        }).catch(() => ({ ok: false as const, message: labels.failedGeneric }));
        if (!result.ok) {
          setPhase({ kind: 'error', message: result.message });
          return;
        }
        router.push(`${successHref}${successHref.includes('?') ? '&' : '?'}state=${result.state}`);
      },
      modal: {
        ondismiss: () => setPhase((p) => (p.kind === 'verifying' || p.kind === 'error' ? p : { kind: 'dismissed' })),
        confirm_close: true,
      },
    });
    rzp.on('payment.failed', (resp) => {
      const reason = resp.error?.description;
      setPhase({ kind: 'error', message: reason ? labels.failed.replace('{reason}', reason) : labels.failedGeneric });
    });
    setPhase({ kind: 'open' });
    rzp.open();
  }

  const busy = phase.kind === 'opening' || phase.kind === 'verifying';
  return (
    <div className={styles.checkoutAction}>
      {testMode ? (
        <p className={styles.testRibbon} role="note">
          <Icon name="info" size={20} /> {labels.testMode}
        </p>
      ) : null}
      <div aria-live="polite" className={styles.checkoutStatus}>
        {phase.kind === 'error' ? (
          <p className="notice notice-danger" role="alert">
            <Icon name="info" size={20} /> <span>{phase.message}</span>
          </p>
        ) : null}
        {phase.kind === 'dismissed' ? <p className="notice notice-warning">{labels.dismissed}</p> : null}
        {phase.kind === 'verifying' ? <p className="notice notice-success">{labels.verifying}</p> : null}
      </div>
      <button type="button" className="btn btn-primary" onClick={pay} disabled={busy} aria-busy={busy}>
        {phase.kind === 'opening'
          ? labels.opening
          : phase.kind === 'verifying'
            ? labels.verifying
            : phase.kind === 'error' || phase.kind === 'dismissed'
              ? labels.tryAgain
              : labels.pay}
      </button>
    </div>
  );
}
