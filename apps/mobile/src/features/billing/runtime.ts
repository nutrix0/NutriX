import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Where the app runs, for features that need native code compiled into the app (Play Billing, AdMob):
 * - `native`: an Android dev or release build — purchases and ads work.
 * - `expo-go`: the Expo Go preview app, which can't load those modules.
 * - `web`: the browser build.
 * - `unsupported`: anything else (iOS is not a target yet).
 */
export type StoreRuntime = 'native' | 'expo-go' | 'web' | 'unsupported';

export function storeRuntime(
  os: string = Platform.OS,
  env: ExecutionEnvironment | undefined = Constants.executionEnvironment,
): StoreRuntime {
  if (os === 'web') return 'web';
  if (env === ExecutionEnvironment.StoreClient) return 'expo-go';
  if (os === 'android') return 'native';
  return 'unsupported';
}
