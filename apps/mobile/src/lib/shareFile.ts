/**
 * Hands a downloaded file to the user: a browser download on the web, the Android share sheet (save to Files,
 * Drive, WhatsApp…) on the phone, from a copy in the app's cache folder.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export function blobBytes(blob: Blob): Promise<Uint8Array> {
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

/** Saves `blob` as `name` and opens the download / share sheet. Resolves once it has been started. */
export async function saveAndShare(blob: Blob, name: string, mimeType: string): Promise<void> {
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
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}
