/**
 * Progress photos stay on this phone: they are copied into the app's private documents folder and never uploaded.
 * The list (id, date, file) is kept in local storage per account. Not available on the web build.
 */
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { storage } from '@/lib/storage';
import { localDate } from '@/lib/dates';
import { ulid } from '@/lib/ulid';

export interface ProgressPhoto {
  id: string;
  /** file:// URI inside the app's documents folder. */
  uri: string;
  localDate: string;
  takenAt: string;
}

export const photosSupported = Platform.OS !== 'web';

const listKey = (userId: string) => `nutrix.progress.photos.${userId}`;
const folder = (userId: string) => new Directory(Paths.document, 'progress-photos', userId);

/** Newest first; a pure helper so ordering is testable. */
export function sortPhotos(photos: readonly ProgressPhoto[]): ProgressPhoto[] {
  return [...photos].sort((a, b) => b.localDate.localeCompare(a.localDate) || b.takenAt.localeCompare(a.takenAt));
}

/** The oldest and newest photo, for a side-by-side comparison (null with fewer than two). */
export function comparePair(photos: readonly ProgressPhoto[]): [ProgressPhoto, ProgressPhoto] | null {
  if (photos.length < 2) return null;
  const sorted = sortPhotos(photos);
  return [sorted[sorted.length - 1]!, sorted[0]!];
}

export async function listPhotos(userId: string): Promise<ProgressPhoto[]> {
  const list = (await storage.get<ProgressPhoto[]>(listKey(userId))) ?? [];
  // Drop entries whose file has gone (e.g. app data cleared partially).
  const present = list.filter((p) => {
    try {
      return new File(p.uri).exists;
    } catch {
      return false;
    }
  });
  if (present.length !== list.length) await storage.set(listKey(userId), present);
  return sortPhotos(present);
}

export type AddPhotoResult = { status: 'added'; photo: ProgressPhoto } | { status: 'cancelled' } | { status: 'denied' };

/** Takes a photo with the camera or picks one from the gallery, then keeps a private copy. */
export async function addPhoto(userId: string, source: 'camera' | 'library'): Promise<AddPhotoResult> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { status: 'denied' };
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, exif: false };
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return { status: 'cancelled' };

  const dir = folder(userId);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const id = ulid();
  const ext = (result.assets[0].uri.split('.').pop() ?? 'jpg').toLowerCase().slice(0, 4);
  const target = new File(dir, `${id}.${ext}`);
  await new File(result.assets[0].uri).copy(target);
  const photo: ProgressPhoto = { id, uri: target.uri, localDate: localDate(), takenAt: new Date().toISOString() };
  const list = (await storage.get<ProgressPhoto[]>(listKey(userId))) ?? [];
  await storage.set(listKey(userId), [...list, photo]);
  return { status: 'added', photo };
}

export async function deletePhoto(userId: string, id: string): Promise<void> {
  const list = (await storage.get<ProgressPhoto[]>(listKey(userId))) ?? [];
  const photo = list.find((p) => p.id === id);
  if (photo) {
    try {
      const f = new File(photo.uri);
      if (f.exists) f.delete();
    } catch {
      // Already gone.
    }
  }
  await storage.set(
    listKey(userId),
    list.filter((p) => p.id !== id),
  );
}
