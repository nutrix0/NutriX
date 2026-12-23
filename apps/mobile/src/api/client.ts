import { createApi, type Tokens, type TokenStore } from '@nutrix/api';
import { Platform } from 'react-native';
import { currentLanguage } from '@/i18n';
import { config } from '@/lib/config';
import { secure } from '@/lib/secure';

const REFRESH_KEY = 'nutrix.refreshToken';

type Listener = () => void;

/** Access token in memory only; the rotating refresh token in secure storage. */
class AppTokenStore implements TokenStore {
  private access: string | null = null;
  private listeners = new Set<Listener>();

  getAccessToken() {
    return this.access;
  }
  getRefreshToken() {
    return secure.get(REFRESH_KEY);
  }
  async save(tokens: Tokens) {
    this.access = tokens.accessToken;
    await secure.set(REFRESH_KEY, tokens.refreshToken);
  }
  async clear() {
    this.access = null;
    await secure.remove(REFRESH_KEY);
  }
  /** Notified when the server ends the session (refresh rejected). */
  onSignedOut(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  emitSignedOut() {
    for (const l of this.listeners) l();
  }
}

export const tokens = new AppTokenStore();

export const api = createApi({
  baseUrl: config.apiUrl,
  tokens,
  locale: currentLanguage,
  onSignedOut: () => tokens.emitSignedOut(),
  device: { platform: Platform.OS === 'web' ? 'web' : 'android', appVersion: config.appVersion },
});

export type { ApiError, Schemas } from '@nutrix/api';
