/**
 * Downloads the CSV export or the PDF report and hands it to the user: a browser download on the web, the
 * Android share sheet (save to Files, Drive, WhatsApp…) on the phone. Uses the signed-in API client, so an
 * expired access token is refreshed like any other request.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { api } from '@/api/client';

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

function blobBytes(blob: Blob): Promise<Uint8Array> {
  // FileReader works on every React Native version (Blob.arrayBuffer is newer).
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (result instanceof ArrayBuffer) return resolve(new Uint8Array(result));
      if (typeof result === 'string') {
        const b64 = result.slice(result.indexOf(',') + 1);
        const bin = globalThis.atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return resolve(out);
      }
      reject(new Error('Could not read the file'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    if (Platform.OS === 'web') reader.readAsArrayBuffer(blob);
    else reader.readAsDataURL(blob);
  });
}

/** Fetches and shares/saves the file. Resolves when the share sheet or download has been started. */
export async function exportProgress(req: ExportRequest): Promise<void> {
  const blob = await download(req);
  const name = exportFileName(req);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(await blobBytes(blob));
  await Sharing.shareAsync(file.uri, {
    mimeType: req.kind === 'csv' ? 'text/csv' : 'application/pdf',
    dialogTitle: name,
  });
}
