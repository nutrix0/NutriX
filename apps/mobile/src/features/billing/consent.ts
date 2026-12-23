/**
 * Google's User Messaging Platform (UMP) consent step, required before any ad request. In regions where consent
 * is required (EEA, UK, …) Google shows its consent form; elsewhere `canRequestAds` is true straight away. The
 * AdMob SDK is initialised only after this step, and only personalised-ads consent unlocks personalised ads.
 */
import { useQuery } from '@tanstack/react-query';
import type { AdsConsentState } from './ads';
import type { MobileAdsModule } from './native/modules';
import { loadMobileAds } from './native/modules';
import { storeRuntime } from './runtime';

let pending: Promise<AdsConsentState> | null = null;

export async function gatherAdsConsent(mod: MobileAdsModule): Promise<AdsConsentState> {
  // NutriX is for adults (18+), so requests are never tagged as under the age of consent.
  const info = await mod.AdsConsent.gatherConsent({ tagForUnderAgeOfConsent: false });
  if (!info.canRequestAds) return { canRequestAds: false, personalised: false };
  let personalised = false;
  try {
    const choices = await mod.AdsConsent.getUserChoices();
    personalised = choices.selectPersonalisedAds && choices.storeAndAccessInformationOnDevice;
  } catch {
    personalised = false;
  }
  await mod.default().initialize();
  return { canRequestAds: true, personalised };
}

/** Runs the consent step once per app launch; a failure means no ads (never an error for the user). */
export function ensureAdsConsent(): Promise<AdsConsentState> {
  const mod = loadMobileAds();
  if (!mod) return Promise.resolve({ canRequestAds: false, personalised: false });
  pending ??= gatherAdsConsent(mod).catch(() => {
    pending = null;
    return { canRequestAds: false, personalised: false };
  });
  return pending;
}

export function useAdsConsent(enabled: boolean) {
  return useQuery({
    queryKey: ['ads', 'consent'],
    queryFn: ensureAdsConsent,
    enabled: enabled && storeRuntime() === 'native',
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Whether Google requires an "Ad privacy choices" entry for this user (EEA/UK); shown in Privacy settings. */
export function useAdPrivacyOptions() {
  return useQuery({
    queryKey: ['ads', 'privacyOptions'],
    enabled: storeRuntime() === 'native',
    queryFn: async () => {
      const mod = loadMobileAds();
      if (!mod) return false;
      const info = await mod.AdsConsent.getConsentInfo();
      return info.privacyOptionsRequirementStatus === mod.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
    },
  });
}

export async function showAdPrivacyOptions(): Promise<void> {
  const mod = loadMobileAds();
  if (!mod) return;
  await mod.AdsConsent.showPrivacyOptionsForm();
  pending = null; // choices may have changed: ask again before the next ad
}
