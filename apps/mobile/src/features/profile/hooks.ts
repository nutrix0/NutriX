import { data, type Schemas } from '@nutrix/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';
import { api } from '@/api/client';
import { keys } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { currentLanguage } from '@/i18n';

export type LegalDoc = Schemas['LegalDocument']['doc'];
export type ConsentState = Schemas['ConsentState'];
export type ConsentPurpose = ConsentState['purpose'];

export const LEGAL_DOCS: readonly LegalDoc[] = ['terms', 'privacy-notice', 'health-disclaimer'];
export const isLegalDoc = (v: unknown): v is LegalDoc =>
  typeof v === 'string' && (LEGAL_DOCS as readonly string[]).includes(v);

export const channel = (): 'android' | 'web' => (Platform.OS === 'web' ? 'web' : 'android');

/** A legal document in the current language (the key includes the language so switching refetches). */
export function useLegalDocument(doc: LegalDoc) {
  const lang = currentLanguage();
  return useQuery({
    queryKey: [...keys.legal(doc), lang],
    queryFn: async () => data(await api.GET('/v1/legal/{doc}', { params: { path: { doc } } })),
    staleTime: 5 * 60_000,
  });
}

export function useConsents() {
  return useQuery({
    queryKey: keys.consents,
    queryFn: async () => data(await api.GET('/v1/privacy/consents')).consents,
  });
}

export function useUpdateConsent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { purpose: ConsentPurpose; granted: boolean; noticeVersion: string }) =>
      data(
        await api.PUT('/v1/privacy/consents/{purpose}', {
          params: { path: { purpose: v.purpose } },
          body: { granted: v.granted, noticeVersion: v.noticeVersion, channel: channel() },
        }),
      ),
    onSuccess: (state) => {
      qc.setQueryData<ConsentState[]>(keys.consents, (old) =>
        old?.map((c) => (c.purpose === state.purpose ? state : c)),
      );
      if (state.purpose === 'health_data_processing') {
        // Health answers are deleted on withdrawal and drive safety screening and targets.
        void qc.invalidateQueries({ queryKey: ['health'] });
        void qc.invalidateQueries({ queryKey: ['targets'] });
        void qc.invalidateQueries({ queryKey: ['workouts'] });
      }
    },
  });
}

/** PATCH /v1/me, then refresh the signed-in account. */
export function useUpdateMe() {
  const { reloadMe } = useAuth();
  return useMutation({
    mutationFn: async (body: Schemas['UpdateMeRequest']) => data(await api.PATCH('/v1/me', { body })),
    onSuccess: () => reloadMe(),
  });
}

export function useSessions() {
  return useQuery({
    queryKey: keys.sessionsList,
    queryFn: async () => data(await api.GET('/v1/auth/sessions')).sessions,
  });
}

/** Locale-aware date and time, e.g. "24 Dec 2026, 7:15 pm". */
export function formatDateTime(iso: string, withTime = true): string {
  const locale = currentLanguage() === 'hi' ? 'hi-IN' : 'en-IN';
  try {
    return new Intl.DateTimeFormat(
      locale,
      withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' },
    ).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}
