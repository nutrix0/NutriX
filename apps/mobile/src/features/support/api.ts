import { ApiError, data } from '@nutrix/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';
import { api } from '@/api/client';
import { config } from '@/lib/config';
import type { SupportTicket, TicketCategory } from './types';

export const supportKeys = {
  tickets: ['support', 'tickets'] as const,
  ticket: (id: string) => ['support', 'ticket', id] as const,
};

export function useTickets() {
  return useQuery({
    queryKey: supportKeys.tickets,
    queryFn: async () => data(await api.GET('/v1/support/tickets')),
  });
}

export function useTicket(id: string) {
  return useQuery({
    queryKey: supportKeys.ticket(id),
    queryFn: async () => data(await api.GET('/v1/support/tickets/{id}', { params: { path: { id } } })),
    enabled: !!id,
  });
}

/**
 * Sends a ticket. Tickets aren't queued offline: a failed send keeps what was typed on screen and
 * says to try again (support needs the person reachable anyway, and a reply arrives online).
 */
export function useCreateTicket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { subject: string; category: TicketCategory; message: string }) =>
      data(
        await api.POST('/v1/support/tickets', {
          body: { subject: input.subject.trim(), category: input.category, message: input.message.trim() },
        }),
      ),
    onSuccess: (ticket) => {
      qc.setQueryData(supportKeys.ticket(ticket.id), ticket);
      void qc.invalidateQueries({ queryKey: supportKeys.tickets });
    },
  });
}

export function useReply(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (message: string) =>
      data(
        await api.POST('/v1/support/tickets/{id}/messages', {
          params: { path: { id } },
          body: { message: message.trim() },
        }),
      ),
    onSuccess: (ticket: SupportTicket) => {
      qc.setQueryData(supportKeys.ticket(id), ticket);
      void qc.invalidateQueries({ queryKey: supportKeys.tickets });
    },
  });
}

/** The API's platform value for this build. */
export const feedbackPlatform = (): 'android' | 'ios' | 'web' =>
  Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'web';

/** Screen names the API accepts (letters, digits, `_ . / -`, up to 60). */
export const feedbackScreen = (screen: string | undefined) => {
  const s = (screen ?? '').replace(/[^a-z0-9_./-]/gi, '_').slice(0, 60);
  return s || undefined;
};

export function useSendFeedback() {
  return useMutation({
    mutationFn: async (input: { rating: number; message: string; screen?: string }) => {
      const message = input.message.trim();
      const screen = feedbackScreen(input.screen);
      return data(
        await api.POST('/v1/feedback', {
          body: {
            rating: input.rating,
            ...(message ? { message } : {}),
            ...(screen ? { screen } : {}),
            appVersion: config.appVersion,
            platform: feedbackPlatform(),
          },
        }),
      );
    },
  });
}

/** Key in the `support` namespace for a send failure, or null to use the generic message. */
export function supportErrorKey(err: unknown): string | null {
  if (!(err instanceof ApiError)) return 'errors.generic';
  if (err.status === 0 || err.code === 'NETWORK_ERROR') return 'errors.offline';
  if (err.status === 429 || err.code === 'RATE_LIMITED') return 'errors.rateLimited';
  if (err.status === 409) return 'errors.closed';
  if (err.status === 404) return 'errors.notFound';
  return null;
}
