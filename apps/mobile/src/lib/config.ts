import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * API base URL. Set EXPO_PUBLIC_API_URL for a device on the LAN or for staging/production.
 * Defaults: the Android emulator reaches the host as 10.0.2.2; web and iOS use localhost.
 */
function defaultApiUrl(): string {
  if (Platform.OS === 'android') return 'http://10.0.2.2:4000';
  return 'http://localhost:4000';
}

export const config = {
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl()).replace(/\/$/, ''),
  appVersion: Constants.expoConfig?.version ?? '0.0.0',
  /** Google Sign-In needs OAuth client ids; the button is hidden until they are configured. */
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  /** Public support address, shown where someone can't use in-app support (e.g. a suspended account). */
  supportEmail: (process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '').trim(),
} as const;
