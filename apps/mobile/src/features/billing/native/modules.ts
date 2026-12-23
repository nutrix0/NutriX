/**
 * Loads the native SDKs on demand, only in a build that contains them (see ../runtime.ts). Requiring them in
 * Expo Go or on the web would throw at import time, so nothing else in the app imports these packages directly.
 * The `.web.ts` twin keeps them out of the web bundle altogether.
 */
import type * as ExpoIap from 'expo-iap';
import type * as MobileAds from 'react-native-google-mobile-ads';
import { storeRuntime } from '../runtime';

export type ExpoIapModule = typeof ExpoIap;
export type MobileAdsModule = typeof MobileAds;

let iap: ExpoIapModule | null | undefined;
let ads: MobileAdsModule | null | undefined;

export function loadExpoIap(): ExpoIapModule | null {
  if (iap !== undefined) return iap;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy on purpose: importing it in Expo Go throws
    iap = storeRuntime() === 'native' ? (require('expo-iap') as ExpoIapModule) : null;
  } catch {
    iap = null;
  }
  return iap;
}

export function loadMobileAds(): MobileAdsModule | null {
  if (ads !== undefined) return ads;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy on purpose: importing it in Expo Go throws
    ads = storeRuntime() === 'native' ? (require('react-native-google-mobile-ads') as MobileAdsModule) : null;
  } catch {
    ads = null;
  }
  return ads;
}

/** Tests only: forget the loaded modules. */
export function resetNativeModules() {
  iap = undefined;
  ads = undefined;
}
