import { Alert, Platform } from 'react-native';

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
}

/** Yes/no dialog that also works in the web build (React Native Web's Alert has no buttons). */
export function confirm(o: ConfirmOptions): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(globalThis.confirm?.(o.body ? `${o.title}\n\n${o.body}` : o.title) ?? false);
  }
  return new Promise((resolve) => {
    Alert.alert(
      o.title,
      o.body,
      [
        { text: o.cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: o.confirmLabel, style: o.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export function notify(title: string, body?: string): void {
  if (Platform.OS === 'web') {
    globalThis.alert?.(body ? `${title}\n\n${body}` : title);
    return;
  }
  Alert.alert(title, body);
}
