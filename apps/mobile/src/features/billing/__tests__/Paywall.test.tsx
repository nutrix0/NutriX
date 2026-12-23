import { fireEvent, render, screen } from '@testing-library/react-native';
import i18n from '@/i18n';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { AdSlot } from '../components/AdSlot';
import { Paywall, type PaywallProps } from '../components/Paywall';
import type { StoreOffer } from '../playStore';
import { FREE_ENTITLEMENT, type Entitlement } from '../types';
import { plansResponse, premiumEntitlement } from './fixtures';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/api/client', () => ({ api: {} }));

const plans = plansResponse();
const offers: StoreOffer[] = [
  { planId: 'premium_monthly', productId: 'premium', basePlanId: 'monthly', offerToken: 'm', displayPrice: '₹29.00' },
  { planId: 'premium_yearly', productId: 'premium', basePlanId: 'yearly', offerToken: 'y', displayPrice: '₹249.00' },
];
const premium: Entitlement = premiumEntitlement();

async function renderPaywall(over: Partial<PaywallProps> = {}) {
  const props: PaywallProps = {
    plans,
    entitlement: FREE_ENTITLEMENT,
    premium: false,
    cached: false,
    flow: { kind: 'ready', offers },
    selected: 'premium_yearly',
    onSelect: jest.fn(),
    onRestore: jest.fn(),
    onManage: jest.fn(),
    ...over,
  };
  const view = await render(
    <ThemeProvider>
      <Paywall {...props} />
    </ThemeProvider>,
  );
  return { props, view };
}

describe('Paywall', () => {
  it("lists the server's benefits as now or later, and that free stays free", async () => {
    await renderPaywall();
    expect(screen.getByText('Available now')).toBeTruthy();
    expect(screen.getByText('No ads anywhere')).toBeTruthy();
    expect(screen.getByText('Coming later')).toBeTruthy();
    expect(screen.getByText('AI coach: up to 30 messages a day')).toBeTruthy();
    expect(screen.getByText(/are free and will stay free/)).toBeTruthy();
  });

  it("shows Play's localized prices, the yearly saving and the renewal terms", async () => {
    await renderPaywall();
    expect(screen.getByText('₹29.00 a month')).toBeTruthy();
    expect(screen.getByText('₹249.00 a year')).toBeTruthy();
    expect(screen.getByText('About 28% less than paying monthly (₹20.75 a month)')).toBeTruthy();
    expect(screen.getByText('Prices include GST.')).toBeTruthy();
    expect(screen.getByText(/renews automatically at the same price until you cancel it in Google Play/)).toBeTruthy();
  });

  it('selects a plan', async () => {
    const { props } = await renderPaywall();
    await fireEvent.press(screen.getByLabelText('Monthly, ₹29.00'));
    expect(props.onSelect).toHaveBeenCalledWith('premium_monthly');
    expect(screen.getByLabelText('Yearly, ₹249.00').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('restores purchases', async () => {
    const { props } = await renderPaywall();
    await fireEvent.press(screen.getByText('Restore purchases'));
    expect(props.onRestore).toHaveBeenCalled();
  });

  it('says "coming soon" where it can\'t sell, with server prices and no buying elsewhere', async () => {
    await renderPaywall({ flow: { kind: 'unavailable', reason: 'not_configured' } });
    expect(screen.getByText('Subscriptions in the app are coming soon')).toBeTruthy();
    expect(screen.getByText('₹29 a month')).toBeTruthy();
    expect(screen.queryByText('Restore purchases')).toBeNull();
    expect(screen.queryByText(/website/i)).toBeNull();
  });

  it('explains Expo Go', async () => {
    await renderPaywall({ flow: { kind: 'unavailable', reason: 'expo-go' } });
    expect(screen.getByText(/This preview app can't make purchases/)).toBeTruthy();
  });

  it.each([
    [{ kind: 'pending', offers }, /still being processed/],
    [{ kind: 'success', offers, entitlement: premium, restored: false }, /Premium is on\. Thank you/],
    [{ kind: 'success', offers, entitlement: premium, restored: true }, /subscription is restored/],
    [{ kind: 'error', offers, error: 'network' }, /You won't be charged twice/],
    [{ kind: 'error', offers, error: 'verify' }, /couldn't confirm this purchase/],
    [{ kind: 'error', offers, error: 'already_subscribed' }, /already has Premium/],
    [{ kind: 'error', offers, error: 'in_use' }, /belongs to another NutriX account/],
    [{ kind: 'ready', offers, notice: 'nothing_to_restore' }, /No subscription found/],
  ] as const)('shows the outcome %#', async (flow, text) => {
    await renderPaywall({ flow: flow as PaywallProps['flow'] });
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('shows the subscription status and Play management for premium users', async () => {
    const { props } = await renderPaywall({ entitlement: premium, premium: true });
    expect(screen.getByText("You're on Premium")).toBeTruthy();
    expect(screen.getByText('Yearly plan')).toBeTruthy();
    expect(screen.getByText('Bought on Google Play')).toBeTruthy();
    expect(screen.getByText(/Renews on 23 December 2027/)).toBeTruthy();
    expect(screen.queryByText('Choose a plan')).toBeNull();
    await fireEvent.press(screen.getByText('Manage subscription'));
    expect(props.onManage).toHaveBeenCalled();
  });

  it('says when a cancelled subscription ends', async () => {
    await renderPaywall({ entitlement: premiumEntitlement({ cancelAtPeriodEnd: true }), premium: true });
    expect(screen.getByText(/Ends on 23 December 2027; it won't renew/)).toBeTruthy();
  });

  it('gives web subscribers premium in the app, managed where they bought it', async () => {
    await renderPaywall({ entitlement: { ...premium, source: 'razorpay' }, premium: true });
    expect(screen.getByText('Bought on the NutriX website')).toBeTruthy();
    expect(screen.queryByText('Manage subscription')).toBeNull();
  });

  it('warns about a failed renewal during the grace period', async () => {
    await renderPaywall({
      entitlement: { ...premium, status: 'grace', graceUntil: '2027-12-30T00:00:00.000Z' },
      premium: true,
    });
    expect(screen.getByText(/Premium continues until 30 December 2027 while Google Play retries/)).toBeTruthy();
  });

  it('tells Play subscribers where to manage it when Play is not available here', async () => {
    await renderPaywall({ entitlement: premium, premium: true, onManage: undefined });
    expect(screen.queryByText('Manage subscription')).toBeNull();
    expect(screen.getByText(/Payments & subscriptions/)).toBeTruthy();
  });

  it('says when the status comes from the offline cache', async () => {
    await renderPaywall({ entitlement: premium, premium: true, cached: true });
    expect(screen.getByText(/Shown from this phone/)).toBeTruthy();
  });

  it('shows the paywall in Hindi', async () => {
    await i18n.changeLanguage('hi');
    await renderPaywall();
    expect(screen.getByText('कहीं कोई विज्ञापन नहीं')).toBeTruthy();
    expect(screen.getByText('कीमतों में GST शामिल है।')).toBeTruthy();
    await i18n.changeLanguage('en');
  });
});

describe('AdSlot', () => {
  it('renders nothing outside an Android build (tests run as a non-Android platform)', async () => {
    const view = await render(
      <ThemeProvider>
        <AdSlot screen="today" />
      </ThemeProvider>,
    );
    expect(view.toJSON()).toBeNull();
  });
});
