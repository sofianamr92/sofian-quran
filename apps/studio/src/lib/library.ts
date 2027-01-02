import { parseProject } from './project';
import type { ProjectData } from './project';

/**
 * A real project library in the browser: many projects, kept in IndexedDB so
 * they survive reloads and stay available offline. No account, no server.
 */
const DB_NAME = 'sofian-quran-library';
const STORE = 'projects';

export interface LibraryEntry {
    id: string;
    name: string;
    updatedAt: number;
    data: ProjectData;
}

function openDb(): Promise<IDBDatabase | null> {
    return new Promise((resolve) => {
        if (typeof indexedDB === 'undefined') {
            resolve(null);
            return;
        }
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
    });
}

export async function listProjects(): Promise<LibraryEntry[]> {
    const db = await openDb();
    if (!db) return [];
    const entries = await new Promise<LibraryEntry[]>((resolve) => {
        const tx = db.transaction(STORE, 'readonly');
        const request = tx.objectStore(STORE).getAll();
        request.onsuccess = () => resolve((request.result as LibraryEntry[]) ?? []);
        request.onerror = () => resolve([]);
    });
    db.close();
    return entries.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveProject(entry: LibraryEntry): Promise<boolean> {
    const db = await openDb();
    if (!db) return false;
    const ok = await new Promise<boolean>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(entry);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
    });
    db.close();
    return ok;
}

export async function deleteProject(id: string): Promise<void> {
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
    });
    db.close();
}

export function newProjectId(): string {
    return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Anything read back from storage is re-validated before it reaches the app. */
export function safeProject(raw: unknown): ProjectData | null {
    if (!raw || typeof raw !== 'object') return null;
    return parseProject(raw);
}
