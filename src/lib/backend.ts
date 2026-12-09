import { createStore, get, set, del } from 'idb-keyval';
import type { CollectionName, DocName } from './types';

type Listener = (data: any) => void;
export type Unsub = () => void;

/** A storage backend. Everything the app persists goes through this. */
export interface Backend {
  kind: 'local' | 'cloud';
  watchCollection(col: CollectionName, cb: (docs: any[]) => void): Unsub;
  watchDoc(name: DocName, cb: (doc: any | undefined) => void): Unsub;
  put(col: CollectionName, id: string, data: any): Promise<void>;
  remove(col: CollectionName, id: string): Promise<void>;
  putDoc(name: DocName, data: any): Promise<void>;
  getPhotoData(id: string): Promise<string | undefined>;
  putPhotoData(id: string, dataUrl: string): Promise<void>;
  removePhotoData(id: string): Promise<void>;
}

/** On-device backend using IndexedDB. Works fully offline with no account. */
export function createLocalBackend(namespace = 'local'): Backend {
  // IndexedDB can be unavailable (private browsing, embedded previews): fall back to memory so the app still runs.
  let store: ReturnType<typeof createStore> | null = null;
  try { store = createStore(`park-passport-${namespace}`, 'kv'); } catch { store = null; }
  const mem = new Map<string, any>();
  const iget = async (k: string) => { if (!store) return mem.get(k); try { return await get(k, store); } catch { store = null; return mem.get(k); } };
  const iset = async (k: string, v: any) => { mem.set(k, v); if (!store) return; try { await set(k, v, store); } catch { store = null; } };
  const idel = async (k: string) => { mem.delete(k); if (!store) return; try { await del(k, store); } catch { store = null; } };
  const listeners = new Map<string, Set<Listener>>();
  const cache = new Map<string, any>();

  const emit = (key: string, value: any) => listeners.get(key)?.forEach((l) => l(value));
  const load = async (key: string, fallback: any) => {
    if (cache.has(key)) return cache.get(key);
    const v = (await iget(key)) ?? fallback;
    cache.set(key, v);
    return v;
  };
  const watch = (key: string, fallback: any, cb: Listener, map: (v: any) => any) => {
    if (!listeners.has(key)) listeners.set(key, new Set());
    const l: Listener = (v) => cb(map(v));
    listeners.get(key)!.add(l);
    load(key, fallback).then((v) => cb(map(v)));
    return () => listeners.get(key)!.delete(l);
  };

  return {
    kind: 'local',
    watchCollection: (col, cb) => watch(`col:${col}`, {}, cb, (v) => Object.values(v)),
    watchDoc: (name, cb) => watch(`doc:${name}`, undefined, cb, (v) => v),
    async put(col, id, data) {
      const key = `col:${col}`;
      const cur = { ...(await load(key, {})), [id]: { ...data, id } };
      cache.set(key, cur);
      await iset(key, cur);
      emit(key, cur);
    },
    async remove(col, id) {
      const key = `col:${col}`;
      const cur = { ...(await load(key, {})) };
      delete cur[id];
      cache.set(key, cur);
      await iset(key, cur);
      emit(key, cur);
    },
    async putDoc(name, data) {
      const key = `doc:${name}`;
      cache.set(key, data);
      await iset(key, data);
      emit(key, data);
    },
    getPhotoData: (id) => iget(`photo:${id}`),
    putPhotoData: (id, dataUrl) => iset(`photo:${id}`, dataUrl),
    removePhotoData: (id) => idel(`photo:${id}`),
  };
}
