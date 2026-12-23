export const coachKeys = {
  all: ['coach'] as const,
  conversations: ['coach', 'conversations'] as const,
  messages: (conversationId: string) => ['coach', 'messages', conversationId] as const,
  proposals: ['coach', 'proposals'] as const,
  memories: ['coach', 'memories'] as const,
};
