/** "Download my data" (DPDP right to access): everything NutriX holds about the account, as one JSON file. */
import { data } from '@nutrix/api';
import { api } from '@/api/client';
import { localDate } from '@/lib/dates';
import { saveAndShare } from '@/lib/shareFile';

export const dataExportFileName = (date: string): string => `nutrix-my-data-${date}.json`;

export async function downloadMyData(): Promise<void> {
  // Failures (offline, rate limit: 5 a day) are thrown as ApiError by the client.
  const blob = data(await api.GET('/v1/privacy/export', { parseAs: 'blob' })) as unknown as Blob;
  await saveAndShare(blob, dataExportFileName(localDate()), 'application/json');
}
