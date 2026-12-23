import { ApiError, data, type Schemas } from '@nutrix/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { currentLanguage } from '@/i18n';
import type { HealthAnswers } from './forms';

export type HealthProfile = Schemas['HealthProfile'];
export type SafetyAssessment = Schemas['SafetyAssessment'];
export type ConsentState = Schemas['ConsentState'];

export const HEALTH_CONSENT = 'health_data_processing' as const;

export function useQuestionnaire() {
  const lang = currentLanguage();
  return useQuery({
    queryKey: [...keys.healthQuestionnaire, lang],
    queryFn: async () => data(await api.GET('/v1/health-profile/questionnaire')),
    staleTime: 60 * 60_000,
  });
}

/** Saved answers and assessment; null when not answered yet or when consent isn't granted. */
export function useHealthProfile(enabled = true) {
  return useQuery({
    queryKey: keys.healthProfile,
    enabled,
    queryFn: async (): Promise<HealthProfile | null> => {
      try {
        const res = await api.GET('/v1/health-profile');
        return res.response.status === 204 ? null : (res.data ?? null);
      } catch (err) {
        if (err instanceof ApiError && err.code === 'CONSENT_REQUIRED') return null;
        throw err;
      }
    },
  });
}

export function useSaveHealth() {
  return useMutation({
    mutationFn: async (body: HealthAnswers) => data(await api.PUT('/v1/health-profile', { body })),
    onSuccess: (profile) => {
      queryClient.setQueryData(keys.healthProfile, profile);
      // The server recalculates targets (and the training context) after a health change.
      void queryClient.invalidateQueries({ queryKey: ['targets'] });
      void queryClient.invalidateQueries({ queryKey: ['workouts'] });
    },
  });
}

export function useConsents() {
  return useQuery({
    queryKey: keys.consents,
    queryFn: async () => data(await api.GET('/v1/privacy/consents')).consents,
  });
}

export const healthConsentOf = (consents: readonly ConsentState[] | undefined) =>
  consents?.find((c) => c.purpose === HEALTH_CONSENT);

export function useGrantHealthConsent() {
  return useMutation({
    mutationFn: async (noticeVersion: string) =>
      data(
        await api.PUT('/v1/privacy/consents/{purpose}', {
          params: { path: { purpose: HEALTH_CONSENT } },
          body: { granted: true, noticeVersion, channel: Platform.OS === 'web' ? 'web' : 'android' },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.consents });
      void queryClient.invalidateQueries({ queryKey: keys.healthProfile });
    },
  });
}

export function useLegalDoc(doc: 'privacy-notice' | 'terms' | 'health-disclaimer', enabled: boolean) {
  const lang = currentLanguage();
  return useQuery({
    queryKey: [...keys.legal(doc), lang],
    enabled,
    queryFn: async () => data(await api.GET('/v1/legal/{doc}', { params: { path: { doc } } })),
    staleTime: 60 * 60_000,
  });
}
