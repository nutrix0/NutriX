/**
 * Downloads the CSV export or the PDF report and hands it to the user: a browser download on the web, the
 * Android share sheet (save to Files, Drive, WhatsApp…) on the phone. Uses the signed-in API client, so an
 * expired access token is refreshed like any other request.
 */
import { api } from '@/api/client';
import { saveAndShare } from '@/lib/shareFile';

export type ExportRequest =
  { kind: 'csv'; from: string; to: string } | { kind: 'pdf'; range: 'week' | 'month'; date: string };

export const exportFileName = (req: ExportRequest): string =>
  req.kind === 'csv' ? `nutrix-progress-${req.from}-to-${req.to}.csv` : `nutrix-${req.range}-${req.date}.pdf`;

async function download(req: ExportRequest): Promise<Blob> {
  if (req.kind === 'csv') {
    const res = await api.GET('/v1/progress/export.csv', {
      params: { query: { from: req.from, to: req.to } },
      parseAs: 'blob',
    });
    return res.data as Blob;
  }
  const res = await api.GET('/v1/progress/report.pdf', {
    params: { query: { range: req.range, date: req.date } },
    parseAs: 'blob',
  });
  return res.data as Blob;
}

/** Fetches and shares/saves the file. Resolves when the share sheet or download has been started. */
export async function exportProgress(req: ExportRequest): Promise<void> {
  const blob = await download(req);
  await saveAndShare(blob, exportFileName(req), req.kind === 'csv' ? 'text/csv' : 'application/pdf');
}
