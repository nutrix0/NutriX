import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Haptic feedback where supported; silently nothing elsewhere (web, devices without a motor). */
export function tap(kind: 'light' | 'success' | 'warning' = 'light'): void {
  if (Platform.OS === 'web') return;
  const run =
    kind === 'light'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(
          kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
        );
  run.catch(() => undefined);
}
