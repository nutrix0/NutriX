/** Web: neither Play Billing nor AdMob exists in the browser. */
import type * as ExpoIap from 'expo-iap';
import type * as MobileAds from 'react-native-google-mobile-ads';

export type ExpoIapModule = typeof ExpoIap;
export type MobileAdsModule = typeof MobileAds;

export const loadExpoIap = (): ExpoIapModule | null => null;
export const loadMobileAds = (): MobileAdsModule | null => null;
export function resetNativeModules() {}
