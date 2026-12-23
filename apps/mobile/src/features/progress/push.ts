/**
 * Push notifications (Expo Push Service, free). The phone asks for permission and registers its Expo push token
 * only when the user turns on push for at least one category; turning the last one off removes the token.
 * Not available on the web build or without an EAS project id (development builds before `eas init`).
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from '@/api/client';
import { storage } from '@/lib/storage';
import type { NotificationCategory } from './types';

export const pushSupported = Platform.OS === 'android';
const TOKEN_KEY = 'nutrix.push.token';

export type PushRegistration = 'registered' | 'denied' | 'unsupported' | 'unavailable';

function projectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
}

/**
 * Asks for permission and registers this phone. The server sends each push on a channel named after its category,
 * so one Android channel per category is created (users can then silence a category in Android settings too).
 */
export async function registerForPush(channels: Record<NotificationCategory, string>): Promise<PushRegistration> {
  if (!pushSupported) return 'unsupported';
  for (const [id, name] of Object.entries(channels)) {
    // eslint-disable-next-line import/namespace -- AndroidImportance is re-exported through `export *`
    await Notifications.setNotificationChannelAsync(id, { name, importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return 'denied';
  const id = projectId();
  if (!id) return 'unavailable';
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await api.POST('/v1/notifications/push-tokens', { body: { token, platform: 'android' } });
    await storage.set(TOKEN_KEY, token);
    return 'registered';
  } catch {
    return 'unavailable';
  }
}

/** Removes this phone's token from the account (when push is turned off everywhere, or on sign-out). */
export async function unregisterPush(): Promise<void> {
  const token = await storage.get<string>(TOKEN_KEY);
  if (!token) return;
  await api.DELETE('/v1/notifications/push-tokens', { body: { token } }).catch(() => undefined);
  await storage.remove(TOKEN_KEY);
}

/** Opens the screen a tapped push points to, and shows pushes that arrive while the app is open. */
export function listenForPushTaps(open: (link: string | null, notificationId: string | null) => void): () => void {
  if (!pushSupported) return () => undefined;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as Record<string, unknown> | undefined;
    open(
      typeof data?.link === 'string' ? data.link : null,
      typeof data?.notificationId === 'string' ? data.notificationId : null,
    );
  });
  return () => sub.remove();
}
