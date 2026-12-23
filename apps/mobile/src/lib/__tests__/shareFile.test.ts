import * as Sharing from 'expo-sharing';
import { saveAndShare } from '../shareFile';

const files: { name: string; created: boolean; written: Uint8Array | null; deleted: boolean }[] = [];

jest.mock('expo-file-system', () => ({
  Paths: { cache: '/cache' },
  File: class {
    uri: string;
    state: (typeof files)[number];
    constructor(_dir: string, name: string) {
      this.uri = `file:///cache/${name}`;
      this.state = { name, created: false, written: null, deleted: false };
      files.push(this.state);
    }
    get exists() {
      return false;
    }
    delete() {
      this.state.deleted = true;
    }
    create() {
      this.state.created = true;
    }
    write(bytes: Uint8Array) {
      this.state.written = bytes;
      return Promise.resolve();
    }
  },
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

// Jest has no FileReader; React Native's reads blobs as data URLs, which is the path Android takes.
class TestFileReader {
  result: string | ArrayBuffer | null = null;
  error: Error | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(blob: Blob) {
    void blob.arrayBuffer().then((buf) => {
      this.result = `data:${blob.type};base64,${Buffer.from(buf).toString('base64')}`;
      this.onload?.();
    });
  }
}
(globalThis as { FileReader?: unknown }).FileReader = TestFileReader;

describe('saveAndShare (Android)', () => {
  it('writes the bytes to the cache folder and opens the share sheet', async () => {
    const blob = new Blob(['{"ok":true}'], { type: 'application/json' });
    await saveAndShare(blob, 'nutrix-my-data-2026-12-23.json', 'application/json');
    const f = files.at(-1)!;
    expect(f.name).toBe('nutrix-my-data-2026-12-23.json');
    expect(f.created).toBe(true);
    expect(new TextDecoder().decode(f.written!)).toBe('{"ok":true}');
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/nutrix-my-data-2026-12-23.json', {
      mimeType: 'application/json',
      dialogTitle: 'nutrix-my-data-2026-12-23.json',
    });
  });
});
