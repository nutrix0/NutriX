import { AppState } from 'react-native';

/**
 * Calls `fn` when the app comes back to the foreground, and in a browser also when the connection
 * returns (the web build gets an `online` event; native apps retry on foreground and on a timer).
 */
export function onResume(fn: () => void): () => void {
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'active') fn();
  });
  const win = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null;
  win?.addEventListener('online', fn);
  return () => {
    sub.remove();
    win?.removeEventListener('online', fn);
  };
}
