import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { api } from '@/api/client';
import { queryClient } from '@/api/query';
import { routeForLink } from './format';
import { listenForPushTaps } from './push';

/** Tapping a push opens its screen and marks it read. Mount once in the signed-in area. */
export function usePushTaps(): void {
  useEffect(
    () =>
      listenForPushTaps((link, id) => {
        if (id) {
          void api
            .POST('/v1/notifications/{id}/read', { params: { path: { id } } })
            .catch(() => undefined)
            .finally(() => void queryClient.invalidateQueries({ queryKey: ['notifications'] }));
        }
        const route = routeForLink(link);
        router.push((route ?? '/notifications') as Href);
      }),
    [],
  );
}
