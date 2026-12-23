import 'server-only';
import { ApiError, createApi, type NutrixClient, type Schemas } from '@nutrix/api';
import { env } from './env';
import type { Locale } from './locale';

/** Seconds public content (exercises, foods, legal text) is cached before it is refreshed (ISR). */
export const PUBLIC_REVALIDATE = 3600;

const noTokens = {
  getAccessToken: () => null,
  getRefreshToken: async () => null,
  save: async () => {},
  clear: async () => {},
};

/** Client for the API's public, cacheable endpoints. Responses are cached by Next for an hour. */
export function publicApi(locale: Locale, revalidate = PUBLIC_REVALIDATE): NutrixClient {
  return createApi({
    baseUrl: env.apiUrl,
    tokens: noTokens,
    locale: () => locale,
    fetch: (input, init) => fetch(new Request(input, init), { next: { revalidate } }),
  });
}

export const isNotFound = (err: unknown) => err instanceof ApiError && err.status === 404;

export type ExerciseSummary = Schemas['ExerciseSearchResult']['items'][number];
export type FoodSummary = Schemas['FoodSearchResult']['items'][number];
export type ExerciseDetail = Schemas['ExerciseDetail'];
export type FoodDetail = Schemas['FoodDetail'];
