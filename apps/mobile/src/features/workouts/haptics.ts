import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { announce } from '@/lib/announce';

/**
 * Feedback for a completed action: a haptic tick where supported (silently nothing on the web or without a
 * motor), and, when `message` is given, a screen-reader announcement of the result.
 */
export function tap(kind: 'light' | 'success' | 'warning' = 'light', message?: string): void {
  if (message) announce(message);
  if (Platform.OS === 'web') return;
  const run =
    kind === 'light'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(
          kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
        );
  run.catch(() => undefined);
}
