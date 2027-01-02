import { emptyMedia, parseProject } from './project';
import type { ProjectData } from './project';

const DB_NAME = 'sofian-quran';
const STORE = 'projects';
const LOCAL_KEY = 'sofian-quran:last-project';

function openDb(): Promise<IDBDatabase | null> {
    return new Promise((resolve) => {
        if (typeof indexedDB === 'undefined') {
            resolve(null);
            return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
    });
}

async function idbPut(key: string, value: unknown): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
    });
    db.close();
}

async function idbGet<T>(key: string): Promise<T | null> {
    const db = await openDb();
    if (!db) return null;
    const value = await new Promise<T | null>((resolve) => {
        const tx = db.transaction(STORE, 'readonly');
        const request = tx.objectStore(STORE).get(key);
        request.onsuccess = () => resolve((request.result as T) ?? null);
        request.onerror = () => resolve(null);
    });
    db.close();
    return value;
}

async function idbDelete(key: string): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
    });
    db.close();
}

/**
 * Settings go to localStorage (tiny, synchronous to read), media goes to
 * IndexedDB because a photo and a reciter easily blow past the 5 MB quota.
 */
export async function saveLocalProject(project: ProjectData): Promise<void> {
    const { media, ...rest } = project;
    try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(rest));
    } catch {
        // private mode or quota: the IndexedDB copy still holds the media
    }
    await idbPut('media', media);
}

export async function loadLocalProject(): Promise<ProjectData | null> {
    let settings: unknown = null;
    try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) settings = JSON.parse(raw);
    } catch {
        settings = null;
    }
    const media = (await idbGet<ProjectData['media']>('media')) ?? emptyMedia();
    if (!settings && !media.audioDataUrl && !media.photoDataUrl) return null;
    const parsed = parseProject({ ...(settings as object), media });
    return parsed;
}

export async function clearLocalProject(): Promise<void> {
    try {
        localStorage.removeItem(LOCAL_KEY);
    } catch {
        // ignore
    }
    await idbDelete('media');
}
