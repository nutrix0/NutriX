// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { Checkout, type CheckoutLabels } from '@/components/billing/Checkout';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

const labels: CheckoutLabels = {
  pay: 'Continue to payment',
  opening: 'Opening…',
  verifying: 'Confirming…',
  dismissed: 'Window closed.',
  failed: 'Failed: {reason}',
  failedGeneric: 'Failed.',
  scriptFailed: 'Script failed.',
  tryAgain: 'Try again',
  testMode: 'Test mode',
};

interface FakeOptions {
  handler: (resp: unknown) => Promise<void>;
  modal: { ondismiss: () => void };
  subscription_id: string;
  description: string;
}
let lastOptions: FakeOptions | null = null;
let failedCb: ((resp: { error?: { description?: string } }) => void) | null = null;

beforeEach(() => {
  push.mockReset();
  lastOptions = null;
  failedCb = null;
  // Loaded "as the checkout page", so the component doesn't reload itself for its CSP.
  window.history.replaceState(null, '', '/app/billing/checkout?plan=premium_monthly');
  window.Razorpay = class {
    constructor(o: Record<string, unknown>) {
      lastOptions = o as unknown as FakeOptions;
    }
    open() {}
    on(_e: string, cb: typeof failedCb) {
      failedCb = cb;
    }
  } as unknown as Window['Razorpay'];
});
afterEach(cleanup);

const started = {
  ok: true as const,
  keyId: 'rzp_test_abc',
  subscriptionId: 'sub_123',
  email: 'a@example.com',
  name: null,
  description: 'Premium · monthly',
};

function setup(over: Partial<Parameters<typeof Checkout>[0]> = {}) {
  const start = vi.fn().mockResolvedValue(started);
  const verify = vi.fn().mockResolvedValue({ ok: true, state: 'active' });
  render(
    <Checkout
      locale="en"
      start={start}
      verify={verify}
      successHref="/app/billing/success"
      description="प्रीमियम · मासिक"
      labels={labels}
      {...over}
    />,
  );
  return { start, verify };
}

const pay = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Continue to payment|Try again/ }));
  });
};

describe('Checkout', () => {
  it('opens Razorpay with the server-created subscription and the localized plan name', async () => {
    const { start } = setup();
    await pay();
    expect(start).toHaveBeenCalledTimes(1);
    expect(lastOptions?.subscription_id).toBe('sub_123');
    expect(lastOptions?.description).toBe('प्रीमियम · मासिक');
    expect(screen.getByRole('note').textContent).toContain('Test mode');
  });

  it('verifies on the server and then goes to the success page', async () => {
    const { verify } = setup();
    await pay();
    await act(async () => {
      await lastOptions?.handler({
        razorpay_payment_id: 'pay_1',
        razorpay_subscription_id: 'sub_123',
        razorpay_signature: 'ab',
      });
    });
    expect(verify).toHaveBeenCalledWith({
      razorpay_payment_id: 'pay_1',
      razorpay_subscription_id: 'sub_123',
      razorpay_signature: 'ab',
    });
    expect(push).toHaveBeenCalledWith('/app/billing/success?state=active');
  });

  it('never treats an incomplete response as paid', async () => {
    const { verify } = setup();
    await pay();
    await act(async () => {
      await lastOptions?.handler({ razorpay_payment_id: 'pay_1' });
    });
    expect(verify).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('Failed.');
  });

  it('shows the reason when a payment fails and reuses the subscription on retry', async () => {
    const { start } = setup();
    await pay();
    act(() => failedCb?.({ error: { description: 'Card declined' } }));
    expect(screen.getByRole('alert').textContent).toContain('Failed: Card declined');
    await pay();
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('says nothing was charged when the window is closed', async () => {
    setup();
    await pay();
    act(() => lastOptions?.modal.ondismiss());
    expect(screen.getByText('Window closed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('reports a server refusal (for example already Premium)', async () => {
    setup({ start: vi.fn().mockResolvedValue({ ok: false, message: 'You already have Premium.' }) });
    await pay();
    expect(screen.getByRole('alert').textContent).toContain('You already have Premium.');
    expect(lastOptions).toBeNull();
  });
});
