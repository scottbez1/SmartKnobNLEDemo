// Autosave of the project and imported media files to IndexedDB.

import type { Project } from '../core/types.ts';

const DB_NAME = 'smartknob-nle';
const DB_VERSION = 1;
const PROJECTS = 'projects';
const MEDIA = 'media';
const CURRENT = 'current';

export const SAVE_FORMAT = 1;

interface SavedProject {
  format: number;
  savedAt: number;
  project: Project;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS);
      if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
  dbPromise.catch(() => (dbPromise = null));
  return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => resolve(req.result);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

export async function saveProject(project: Project): Promise<void> {
  const rec: SavedProject = { format: SAVE_FORMAT, savedAt: Date.now(), project };
  await tx(PROJECTS, 'readwrite', (s) => s.put(rec, CURRENT));
}

export async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  await tx(MEDIA, 'readwrite', (s) => s.put(blob, id));
}

export interface Restored {
  project: Project;
  blobs: Map<string, Blob>;
}

/** Load the saved project and its media files. Returns null if nothing usable is saved. */
export async function loadSaved(): Promise<Restored | null> {
  const rec = await tx<SavedProject | undefined>(PROJECTS, 'readonly', (s) => s.get(CURRENT));
  if (!rec || rec.format !== SAVE_FORMAT || !rec.project) return null;
  const blobs = new Map<string, Blob>();
  const keys = (await tx(MEDIA, 'readonly', (s) => s.getAllKeys())) as string[];
  const wanted = new Set(Object.keys(rec.project.media));
  for (const key of keys) {
    if (!wanted.has(key)) {
      // Media no longer used by the project.
      await tx(MEDIA, 'readwrite', (s) => s.delete(key));
      continue;
    }
    const blob = await tx<Blob | undefined>(MEDIA, 'readonly', (s) => s.get(key));
    if (blob) blobs.set(key, blob);
  }
  return { project: rec.project, blobs };
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export function requestPersistence(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}
