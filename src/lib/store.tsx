import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { createLocalBackend, type Backend } from './backend';
import { createCloudBackend, firebase } from './firebase';
import { DEFAULT_CATEGORIES, type Category } from '../data/constants';
import { DEFAULT_SETTINGS, DEFAULT_WISHLIST, type PhotoMeta, type Settings, type Visit, type Wishlist } from './types';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Average of the categories that were rated (skipped ones don't count). */
export function visitScore(v: Visit): number | null {
  const vals = Object.values(v.ratings || {}).filter((n) => typeof n === 'number' && n > 0);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export function avg(nums: (number | null | undefined)[]): number | null {
  const v = nums.filter((n): n is number => typeof n === 'number');
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

interface StoreValue {
  ready: boolean;
  backend: Backend;
  user: User | null;
  cloudEnabled: boolean;
  visits: Visit[];
  photos: PhotoMeta[];
  settings: Settings;
  wishlist: Wishlist;
  categories: Category[];
  // derived
  visitsByPark: Record<string, Visit[]>;
  visitedIds: Set<string>;
  parkScore: (parkId: string) => number | null;
  parkCategoryScore: (parkId: string, cat: string) => number | null;
  firstVisit: (parkId: string) => Visit | undefined;
  // actions
  saveVisit: (v: Visit) => Promise<void>;
  deleteVisit: (id: string) => Promise<void>;
  addPhoto: (meta: PhotoMeta, full: string) => Promise<void>;
  deletePhoto: (id: string) => Promise<void>;
  getPhoto: (id: string) => Promise<string | undefined>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  setWishlist: (w: Wishlist) => Promise<void>;
}

const Ctx = createContext<StoreValue | null>(null);
const localBackend = createLocalBackend();

export function StoreProvider({ children }: { children: ReactNode }) {
  const fb = firebase();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!fb);

  useEffect(() => {
    if (!fb) return;
    return onAuthStateChanged(fb.auth, (u) => { setUser(u); setAuthReady(true); });
  }, []);

  const backend = useMemo<Backend>(() => (fb && user ? createCloudBackend(user.uid) : localBackend), [user?.uid]);

  const [visits, setVisits] = useState<Visit[]>([]);
  const [photos, setPhotos] = useState<PhotoMeta[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [wishlist, setWishlistState] = useState<Wishlist>(DEFAULT_WISHLIST);
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    setLoaded(0);
    let marked = new Set<string>();
    const mark = (k: string) => { if (!marked.has(k)) { marked.add(k); setLoaded((n) => n + 1); } };
    const unsubs = [
      backend.watchCollection('visits', (d) => { setVisits(d); mark('v'); }),
      backend.watchCollection('photos', (d) => { setPhotos(d); mark('p'); }),
      backend.watchDoc('settings', (d) => { setSettings({ ...DEFAULT_SETTINGS, ...(d || {}) }); mark('s'); }),
      backend.watchDoc('wishlist', (d) => { setWishlistState({ ...DEFAULT_WISHLIST, ...(d || {}) }); mark('w'); }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [backend]);

  const value = useMemo<StoreValue>(() => {
    const visitsByPark: Record<string, Visit[]> = {};
    for (const v of [...visits].sort((a, b) => a.start.localeCompare(b.start))) {
      (visitsByPark[v.parkId] ||= []).push(v);
    }
    const categories = [...DEFAULT_CATEGORIES, ...settings.customCategories.map((c) => ({ ...c, custom: true }))];
    return {
      ready: authReady && loaded >= 4,
      backend,
      user,
      cloudEnabled: !!fb,
      visits,
      photos,
      settings,
      wishlist,
      categories,
      visitsByPark,
      visitedIds: new Set(Object.keys(visitsByPark)),
      parkScore: (id) => avg((visitsByPark[id] || []).map(visitScore)),
      parkCategoryScore: (id, cat) => avg((visitsByPark[id] || []).map((v) => v.ratings?.[cat])),
      firstVisit: (id) => visitsByPark[id]?.[0],
      saveVisit: (v) => backend.put('visits', v.id, { ...v, updatedAt: Date.now() }),
      async deleteVisit(id) {
        for (const p of photos.filter((p) => p.visitId === id)) {
          await backend.remove('photos', p.id);
          await backend.removePhotoData(p.id);
        }
        await backend.remove('visits', id);
      },
      async addPhoto(meta, full) {
        await backend.putPhotoData(meta.id, full);
        await backend.put('photos', meta.id, meta);
      },
      async deletePhoto(id) {
        await backend.remove('photos', id);
        await backend.removePhotoData(id);
      },
      getPhoto: (id) => backend.getPhotoData(id),
      updateSettings: (patch) => backend.putDoc('settings', { ...settings, ...patch }),
      setWishlist: (w) => backend.putDoc('wishlist', w),
    };
  }, [visits, photos, settings, wishlist, backend, user, loaded, authReady]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('StoreProvider missing');
  return v;
}

/** Copy all on-device data into the signed-in cloud account. */
export async function migrateLocalToCloud(target: Backend) {
  const src = createLocalBackend();
  const grab = <T,>(fn: (cb: (d: T) => void) => () => void) =>
    new Promise<T>((res) => { const u = fn((d) => { res(d); setTimeout(u); }); });
  const visits = await grab<any[]>((cb) => src.watchCollection('visits', cb));
  const photos = await grab<any[]>((cb) => src.watchCollection('photos', cb));
  const settings = await grab<any>((cb) => src.watchDoc('settings', cb));
  const wishlist = await grab<any>((cb) => src.watchDoc('wishlist', cb));
  for (const v of visits) await target.put('visits', v.id, v);
  for (const p of photos) {
    const full = await src.getPhotoData(p.id);
    if (full) await target.putPhotoData(p.id, full);
    await target.put('photos', p.id, p);
  }
  if (settings) await target.putDoc('settings', settings);
  if (wishlist) await target.putDoc('wishlist', wishlist);
  return { visits: visits.length, photos: photos.length };
}
