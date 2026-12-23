import { fetch as expoFetch } from 'expo/fetch';
import { api, tokens } from '@/api/client';
import { currentLanguage } from '@/i18n';
import { config } from '@/lib/config';
import { sendCoachMessage, type SendOptions } from './streamClient';

/** The app's coach sender: expo/fetch (streams on Android and the web), the session's tokens. */
export const sendMessage = (o: SendOptions) =>
  sendCoachMessage(
    {
      fetch: (url, init) => expoFetch(url, init as Parameters<typeof expoFetch>[1]) as unknown as Promise<Response>,
      baseUrl: config.apiUrl,
      accessToken: () => tokens.getAccessToken(),
      refresh: () => api.refresh(),
      locale: currentLanguage,
    },
    o,
  );
