/*
 * What the editor keeps in the browser (docs/editor-plan.md): the cut as it is and its files whole, in IndexedDB (they're
 * too big for localStorage, and are no part of the game's save or its backup), and the films director's mode has sent
 * over, waiting to be taken in. Where it can't be kept (a private window, no room), the editor goes on without.
 */
import { cleanCut, type Cut } from './cut';

const DB = 'degen-editor';
let db: Promise<IDBDatabase> | null = null;
const open = () =>
  (db ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('cut');
      r.result.createObjectStore('files');
      r.result.createObjectStore('inbox', { autoIncrement: true });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
/** A piece of work on some of it, done once it's safely written */
async function tx<T>(stores: string[], mode: IDBTransactionMode, work: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  const t = (await open()).transaction(stores, mode);
  const r = work(t);
  return new Promise((ok, no) => {
    t.oncomplete = () => ok(r ? r.result : undefined);
    t.onerror = t.onabort = () => no(t.error);
  });
}

export const keepCut = (cut: Cut) => tx(['cut'], 'readwrite', (t) => void t.objectStore('cut').put(cut, 'now'));
export const keptCut = async (): Promise<Cut | null> => cleanCut(await tx(['cut'], 'readonly', (t) => t.objectStore('cut').get('now')));
export const keepFile = (id: string, b: Blob) => tx(['files'], 'readwrite', (t) => void t.objectStore('files').put(b, id));
export const keptFile = async (id: string): Promise<Blob | null> => {
  const b: unknown = await tx(['files'], 'readonly', (t) => t.objectStore('files').get(id));
  return b instanceof Blob ? b : null;
};
/** Only these files kept (the rest are no clip's any more) */
export const onlyFiles = (ids: ReadonlySet<string>) =>
  tx(['files'], 'readwrite', (t) => {
    const s = t.objectStore('files');
    const r = s.getAllKeys();
    r.onsuccess = () => r.result.forEach((k) => ids.has(String(k)) || s.delete(k));
  });

/** A film sent over from director's mode */
export const sendFilm = (name: string, blob: Blob) => tx(['inbox'], 'readwrite', (t) => void t.objectStore('inbox').add({ name, blob }));
/** The films waiting (each left there until it's safely in: `filmTaken`) */
export async function filmsSent(): Promise<{ key: IDBValidKey; name: string; blob: Blob }[]> {
  const out: { key: IDBValidKey; name: string; blob: Blob }[] = [];
  await tx(['inbox'], 'readonly', (t) => {
    const r = t.objectStore('inbox').openCursor();
    r.onsuccess = () => {
      const c = r.result;
      if (!c) return;
      const f = c.value as { name?: unknown; blob?: unknown };
      if (typeof f?.name === 'string' && f.blob instanceof Blob) out.push({ key: c.primaryKey, name: f.name, blob: f.blob });
      c.continue();
    };
  });
  return out;
}
export const filmTaken = (key: IDBValidKey) => tx(['inbox'], 'readwrite', (t) => void t.objectStore('inbox').delete(key));
