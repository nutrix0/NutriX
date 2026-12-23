/**
 * Account deletion (DPDP right to erasure; Google Play requires it in the app). Deleting is scheduled 30 days
 * ahead and cancellable until then; requesting it ends every session, so the app signs out right after.
 */
import { ApiError, data, type Schemas } from '@nutrix/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { storage } from '@/lib/storage';

export type DeletionStatus = Schemas['DeletionStatus'];
type Me = Schemas['Me'];

export const GRACE_DAYS = 30;
const statusKey = ['privacy', 'deletion'] as const;

/** How the user confirms: their password, or (Google-only accounts) a code emailed to them. */
export const confirmMethod = (me: Pick<Me, 'hasPassword'>): 'password' | 'code' =>
  me.hasPassword ? 'password' : 'code';

/** Whole days until `scheduledFor` (0 on the day itself; never negative). */
export function daysLeft(scheduledFor: string, now: Date = new Date()): number {
  const ms = Date.parse(scheduledFor) - now.getTime();
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

/** "22 January 2027" in the app language. */
export function deletionDate(scheduledFor: string, lang: string): string {
  return new Date(scheduledFor).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export type ConfirmInput = { password: string } | { code: string };

/** Client-side checks before sending; the server checks the password or code itself. */
export function validateConfirm(method: 'password' | 'code', value: string): 'required' | 'codeFormat' | null {
  const v = value.trim();
  if (!v) return 'required';
  if (method === 'code' && !/^\d{6}$/.test(v)) return 'codeFormat';
  return null;
}

export function confirmBody(method: 'password' | 'code', value: string): ConfirmInput {
  // Passwords are sent exactly as typed (spaces can be part of one); codes without stray spaces.
  return method === 'password' ? { password: value } : { code: value.trim() };
}

/** Which field an error belongs to, so a wrong password shows under the field rather than as a banner. */
export function isWrongSecret(err: unknown): boolean {
  return err instanceof ApiError && (err.code === 'INVALID_CREDENTIALS' || err.code === 'INVALID_CODE');
}

export function useDeletionStatus() {
  return useQuery({
    queryKey: statusKey,
    queryFn: async () => data(await api.GET('/v1/privacy/deletion')),
  });
}

export function useSendDeletionCode() {
  return useMutation({
    mutationFn: async () => data(await api.POST('/v1/privacy/deletion/code')),
  });
}

export function useRequestDeletion() {
  return useMutation({
    mutationFn: async (body: ConfirmInput) => data(await api.POST('/v1/privacy/deletion', { body })),
  });
}

export function useCancelDeletion() {
  return useMutation({
    mutationFn: async () => data(await api.DELETE('/v1/privacy/deletion')),
    onSuccess: (status) => {
      queryClient.setQueryData(statusKey, status);
    },
  });
}

/**
 * Requesting deletion ends every session, including this one, so the confirmation is shown after signing out (on
 * the welcome screen) rather than inside the app, where the next request would sign the user out mid-read.
 */
const NOTICE_KEY = 'nutrix.deletionNotice';

export const deletionNotice = {
  save: (scheduledFor: string) => storage.set(NOTICE_KEY, scheduledFor),
  read: () => storage.get<string>(NOTICE_KEY),
  clear: () => storage.remove(NOTICE_KEY),
};
