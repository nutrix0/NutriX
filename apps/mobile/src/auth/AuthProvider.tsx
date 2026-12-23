import { ApiError, data, type Schemas } from '@nutrix/api';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokens } from '@/api/client';
import { queryClient } from '@/api/query';
import { setLanguage } from '@/i18n';
import { deviceTimeZone } from '@/lib/dates';
import { deletionNotice } from '@/features/privacy/deletion';
import { storage } from '@/lib/storage';

/** Last account seen, so a stored session opens offline (workouts and logs work without the server). */
const ME_KEY = 'nutrix.me';
const RETRY_MS = 20_000;

export type Me = Schemas['Me'];
type AuthResult = Schemas['AuthResult'];

type State = { status: 'loading'; user: null } | { status: 'signedOut'; user: null } | { status: 'signedIn'; user: Me };

interface AuthValue {
  state: State;
  /** Saves tokens from login/register/Google and loads the account. */
  signIn(result: AuthResult): Promise<void>;
  signOut(): Promise<void>;
  reloadMe(): Promise<Me | null>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading', user: null });

  const reloadMe = useCallback(async () => {
    try {
      const me = data(await api.GET('/v1/me'));
      setState({ status: 'signedIn', user: me });
      queryClient.setQueryData(['me'], me);
      void storage.set(ME_KEY, me);
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await tokens.clear();
        void storage.remove(ME_KEY);
        setState({ status: 'signedOut', user: null });
      }
      return null;
    }
  }, []);

  // Restore the session on start: refresh token → access token → account. If the server can't be reached but a
  // session is stored, open with the last known account and keep retrying in the background.
  useEffect(() => {
    let alive = true;
    let retry: ReturnType<typeof setInterval> | null = null;
    const stopRetry = () => {
      if (retry) clearInterval(retry);
      retry = null;
    };
    void (async () => {
      const ok = await api.refresh();
      if (!alive) return;
      if (ok) {
        await reloadMe();
        return;
      }
      const stillStored = (await tokens.getRefreshToken()) !== null;
      const cached = stillStored ? await storage.get<Me>(ME_KEY) : null;
      if (!alive) return;
      if (!cached) {
        setState({ status: 'signedOut', user: null });
        return;
      }
      setState({ status: 'signedIn', user: cached });
      queryClient.setQueryData(['me'], cached);
      retry = setInterval(() => {
        void api.refresh().then(async (done) => {
          if (!done || !alive) return;
          stopRetry();
          await reloadMe();
          void queryClient.invalidateQueries();
        });
      }, RETRY_MS);
    })();
    const off = tokens.onSignedOut(() => {
      stopRetry();
      queryClient.clear();
      void storage.remove(ME_KEY);
      setState({ status: 'signedOut', user: null });
    });
    return () => {
      alive = false;
      stopRetry();
      off();
    };
  }, [reloadMe]);

  const signIn = useCallback(async (result: AuthResult) => {
    await tokens.save(result);
    setState({ status: 'signedIn', user: result.user });
    queryClient.setQueryData(['me'], result.user);
    void storage.set(ME_KEY, result.user);
    // The "deletion requested" note on the welcome screen has done its job; the in-app banner takes over.
    void deletionNotice.clear();
    await setLanguage(result.user.locale);
    // Keep the server's time zone in step with the device (used for "today").
    const tz = deviceTimeZone();
    if (result.user.timezone !== tz) {
      void api.PATCH('/v1/me', { body: { timezone: tz } }).catch(() => undefined);
    }
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = await tokens.getRefreshToken();
    if (refreshToken) {
      await api.POST('/v1/auth/logout', { body: { refreshToken } }).catch(() => undefined);
    }
    await tokens.clear();
    await storage.remove(ME_KEY);
    queryClient.clear();
    setState({ status: 'signedOut', user: null });
  }, []);

  const value = useMemo(() => ({ state, signIn, signOut, reloadMe }), [state, signIn, signOut, reloadMe]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
