import { data, type Schemas } from '@nutrix/api';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys, queryClient } from '@/api/query';
import { coachKeys } from './keys';
import type { CoachMessage, CoachProposal, CoachReply } from './types';

type MessageList = Schemas['CoachMessageList'];

export function useConversations() {
  return useInfiniteQuery({
    queryKey: coachKeys.conversations,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) =>
      data(await api.GET('/v1/coach/conversations', { params: { query: { cursor: pageParam } } })),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useCreateConversation() {
  return useMutation({
    mutationFn: async () => data(await api.POST('/v1/coach/conversations', { body: {} })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: coachKeys.conversations }),
  });
}

export function useDeleteConversation() {
  return useMutation({
    mutationFn: async (id: string) => {
      await api.DELETE('/v1/coach/conversations/{id}', { params: { path: { id } } });
      return id;
    },
    onSuccess: (id) => {
      queryClient.removeQueries({ queryKey: coachKeys.messages(id) });
      void queryClient.invalidateQueries({ queryKey: coachKeys.conversations });
      void queryClient.invalidateQueries({ queryKey: coachKeys.proposals });
    },
  });
}

/** Messages newest first; `fetchNextPage` loads older ones. */
export function useMessages(conversationId: string) {
  return useInfiniteQuery({
    queryKey: coachKeys.messages(conversationId),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) =>
      data(
        await api.GET('/v1/coach/conversations/{id}/messages', {
          params: { path: { id: conversationId }, query: { cursor: pageParam, limit: 30 } },
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Puts a finished reply at the top of the cached message list (no refetch flash). */
export function addReplyToCache(conversationId: string, reply: CoachReply) {
  queryClient.setQueryData<{ pages: MessageList[]; pageParams: unknown[] }>(
    coachKeys.messages(conversationId),
    (old) => {
      const fresh = [reply.message as CoachMessage, reply.userMessage];
      if (!old || old.pages.length === 0)
        return { pages: [{ items: fresh, nextCursor: null }], pageParams: [undefined] };
      const ids = new Set(fresh.map((m) => m.id));
      const [first, ...rest] = old.pages;
      const kept = (first?.items ?? []).filter((m) => !ids.has(m.id));
      return { ...old, pages: [{ items: [...fresh, ...kept], nextCursor: first?.nextCursor ?? null }, ...rest] };
    },
  );
  if (reply.proposals.length) void queryClient.invalidateQueries({ queryKey: coachKeys.proposals });
  void queryClient.invalidateQueries({ queryKey: coachKeys.conversations });
}

export function useProposals() {
  return useQuery({
    queryKey: coachKeys.proposals,
    queryFn: async () => data(await api.GET('/v1/coach/proposals')).items,
  });
}

/** What an accepted proposal changed, so the right screens refresh. */
function invalidateAfterAccept(p: CoachProposal) {
  void queryClient.invalidateQueries({ queryKey: coachKeys.proposals });
  if (p.kind === 'targets') {
    void queryClient.invalidateQueries({ queryKey: keys.targets });
    void queryClient.invalidateQueries({ queryKey: keys.targetsHistory });
    void queryClient.invalidateQueries({ queryKey: ['nutrition'] });
  }
  if (p.kind === 'meal_swap') void queryClient.invalidateQueries({ queryKey: ['nutrition'] });
  if (p.kind === 'exercise_swap') void queryClient.invalidateQueries({ queryKey: ['workouts'] });
}

export function useDecideProposal() {
  return useMutation({
    mutationFn: async (v: { id: string; decision: 'accept' | 'reject' }) =>
      v.decision === 'accept'
        ? data(await api.POST('/v1/coach/proposals/{id}/accept', { params: { path: { id: v.id } } }))
        : data(await api.POST('/v1/coach/proposals/{id}/reject', { params: { path: { id: v.id } } })),
    onSuccess: (res, v) => {
      if (v.decision === 'accept') invalidateAfterAccept(res.proposal);
      else void queryClient.invalidateQueries({ queryKey: coachKeys.proposals });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: coachKeys.proposals }),
  });
}

export function useMemories(enabled = true) {
  return useQuery({
    queryKey: coachKeys.memories,
    queryFn: async () => data(await api.GET('/v1/coach/memories')),
    enabled,
  });
}

export function useDeleteMemory() {
  return useMutation({
    mutationFn: async (id: string | 'all') => {
      if (id === 'all') await api.DELETE('/v1/coach/memories');
      else await api.DELETE('/v1/coach/memories/{id}', { params: { path: { id } } });
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: coachKeys.memories }),
  });
}
