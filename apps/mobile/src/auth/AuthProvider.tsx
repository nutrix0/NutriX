import { ApiError, data, type Schemas } from '@nutrix/api';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokens } from '@/api/client';
import { queryClient } from '@/api/query';
import { setLanguage } from '@/i18n';
import { deviceTimeZone } from '@/lib/dates';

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
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await tokens.clear();
        setState({ status: 'signedOut', user: null });
      }
      return null;
    }
  }, []);

  // Restore the session on start: refresh token → access token → account.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const ok = await api.refresh();
      if (!alive) return;
      if (!ok) {
        // Offline with a stored session: stay signed out of server calls but keep the token.
        setState({ status: 'signedOut', user: null });
        return;
      }
      await reloadMe();
    })();
    const off = tokens.onSignedOut(() => {
      queryClient.clear();
      setState({ status: 'signedOut', user: null });
    });
    return () => {
      alive = false;
      off();
    };
  }, [reloadMe]);

  const signIn = useCallback(async (result: AuthResult) => {
    await tokens.save(result);
    setState({ status: 'signedIn', user: result.user });
    queryClient.setQueryData(['me'], result.user);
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
