// Project library and autosave, stored in the browser's IndexedDB.
//
// Stores:
// - projects: one record per project (timeline JSON plus name and dates), keyed by project id
// - media:    imported files as Blobs, keyed by media id, shared by all projects
//             (a duplicated project points at the same files)
// - meta:     small settings, such as which project was open last
//
// Bundled demo clips are fetched from the site, not stored here.

import { randomId } from '../core/id.ts';
import type { Project } from '../core/types.ts';

const DB_NAME = 'smartknob-nle';
const DB_VERSION = 2;
const PROJECTS = 'projects';
const MEDIA = 'media';
const META = 'meta';
/** Key used by the single-project autosave before projects existed. */
const LEGACY_KEY = 'current';
const LAST_OPEN = 'lastOpen';

export const SAVE_FORMAT = 1;

export interface ProjectRecord {
  format: number;
  id: string;
  name: string;
  createdAt: number;
  savedAt: number;
  project: Project;
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  savedAt: number;
  clips: number;
  width: number;
  height: number;
  fps: number;
  /** Length in frames. */
  frames: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS);
      if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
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

function newProjectId(): string {
  return randomId();
}

function frames(p: Project): number {
  let end = 0;
  for (const c of p.clips) end = Math.max(end, c.start + c.duration);
  return end;
}

function isRecord(x: unknown): x is ProjectRecord {
  const r = x as ProjectRecord;
  return !!r && r.format === SAVE_FORMAT && typeof r.id === 'string' && !!r.project;
}

/** Move a project saved by the old single-project autosave into the library. */
async function migrateLegacy(): Promise<void> {
  const old = await tx<{ format: number; savedAt: number; project: Project } | undefined>(PROJECTS, 'readonly', (s) =>
    s.get(LEGACY_KEY),
  );
  if (!old) return;
  if (old.format === SAVE_FORMAT && old.project) {
    const id = newProjectId();
    const rec: ProjectRecord = {
      format: SAVE_FORMAT,
      id,
      name: 'My project',
      createdAt: old.savedAt,
      savedAt: old.savedAt,
      project: old.project,
    };
    await tx(PROJECTS, 'readwrite', (s) => s.put(rec, id));
    await setLastOpen(id);
  }
  await tx(PROJECTS, 'readwrite', (s) => s.delete(LEGACY_KEY));
}

let migrated: Promise<void> | null = null;
function ready(): Promise<void> {
  migrated ??= migrateLegacy();
  return migrated;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  await ready();
  const all = (await tx(PROJECTS, 'readonly', (s) => s.getAll())) as unknown[];
  return all
    .filter(isRecord)
    .map((r) => ({
      id: r.id,
      name: r.name,
      createdAt: r.createdAt,
      savedAt: r.savedAt,
      clips: r.project.clips.length,
      width: r.project.width,
      height: r.project.height,
      fps: r.project.fps,
      frames: frames(r.project),
    }))
    .sort((a, b) => b.savedAt - a.savedAt);
}

/** Create a project record and return its id. */
export async function createProject(name: string, project: Project): Promise<string> {
  await ready();
  const id = newProjectId();
  const now = Date.now();
  const rec: ProjectRecord = { format: SAVE_FORMAT, id, name, createdAt: now, savedAt: now, project };
  await tx(PROJECTS, 'readwrite', (s) => s.put(rec, id));
  return id;
}

export async function saveProject(id: string, name: string, project: Project): Promise<void> {
  await ready();
  const prev = await tx<ProjectRecord | undefined>(PROJECTS, 'readonly', (s) => s.get(id));
  const rec: ProjectRecord = {
    format: SAVE_FORMAT,
    id,
    name,
    createdAt: prev?.createdAt ?? Date.now(),
    savedAt: Date.now(),
    project,
  };
  await tx(PROJECTS, 'readwrite', (s) => s.put(rec, id));
}

export async function renameProject(id: string, name: string): Promise<void> {
  const rec = await tx<ProjectRecord | undefined>(PROJECTS, 'readonly', (s) => s.get(id));
  if (!rec) return;
  await tx(PROJECTS, 'readwrite', (s) => s.put({ ...rec, name }, id));
}

export async function duplicateProject(id: string, name: string): Promise<string | null> {
  const rec = await tx<ProjectRecord | undefined>(PROJECTS, 'readonly', (s) => s.get(id));
  if (!rec) return null;
  return createProject(name, rec.project);
}

/** Delete a project, then any imported files no other project uses. */
export async function deleteProject(id: string): Promise<void> {
  await tx(PROJECTS, 'readwrite', (s) => s.delete(id));
  await collectUnusedMedia();
}

export async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  await tx(MEDIA, 'readwrite', (s) => s.put(blob, id));
}

export interface Restored {
  id: string;
  name: string;
  project: Project;
  blobs: Map<string, Blob>;
}

/** Load a project and the imported files it uses. */
export async function openProject(id: string): Promise<Restored | null> {
  await ready();
  const rec = await tx<unknown>(PROJECTS, 'readonly', (s) => s.get(id));
  if (!isRecord(rec)) return null;
  const blobs = new Map<string, Blob>();
  for (const mediaId of Object.keys(rec.project.media)) {
    if (rec.project.media[mediaId].source.type !== 'file') continue;
    const blob = await tx<Blob | undefined>(MEDIA, 'readonly', (s) => s.get(mediaId));
    if (blob) blobs.set(mediaId, blob);
  }
  return { id: rec.id, name: rec.name, project: rec.project, blobs };
}

export async function getLastOpen(): Promise<string | null> {
  await ready();
  return ((await tx(META, 'readonly', (s) => s.get(LAST_OPEN))) as string | undefined) ?? null;
}

export async function setLastOpen(id: string): Promise<void> {
  await tx(META, 'readwrite', (s) => s.put(id, LAST_OPEN));
}

/**
 * Remove stored files that no project refers to any more.
 * `keep` protects files the open editor still holds (a new import not yet saved).
 */
export async function collectUnusedMedia(keep: Iterable<string> = []): Promise<void> {
  const all = ((await tx(PROJECTS, 'readonly', (s) => s.getAll())) as unknown[]).filter(isRecord);
  const used = new Set([...keep, ...all.flatMap((r) => Object.keys(r.project.media))]);
  const keys = (await tx(MEDIA, 'readonly', (s) => s.getAllKeys())) as string[];
  for (const key of keys) if (!used.has(key)) await tx(MEDIA, 'readwrite', (s) => s.delete(key));
}

/** How much browser storage the app is using, if the browser says. */
export async function storageUsage(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e && e.usage !== undefined && e.quota !== undefined ? { usage: e.usage, quota: e.quota } : null;
  } catch {
    return null;
  }
}

/** Ask the browser not to evict our data under storage pressure (best effort). */
export function requestPersistence(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}
