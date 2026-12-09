import { get, set, createStore } from 'idb-keyval';

/**
 * National Park Service API (https://www.nps.gov/subjects/developer/).
 * Free key: set VITE_NPS_API_KEY in .env or paste it in Settings.
 * Responses are cached on-device so park pages still show info offline.
 */
const BASE = 'https://developer.nps.gov/api/v1';
let cache: ReturnType<typeof createStore> | undefined;
try { cache = createStore('park-passport-nps', 'cache'); } catch { cache = undefined; }
const TTL = 1000 * 60 * 60 * 6; // refresh every 6h when online

export function npsKey(settingsKey?: string) {
  return settingsKey || import.meta.env.VITE_NPS_API_KEY || '';
}

async function fetchCached<T>(path: string, key: string): Promise<{ data: T; cachedAt: number; stale: boolean }> {
  const ck = path;
  const hit = cache ? await get<{ data: T; at: number }>(ck, cache).catch(() => undefined) : undefined;
  if (hit && Date.now() - hit.at < TTL) return { data: hit.data, cachedAt: hit.at, stale: false };
  try {
    const sep = path.includes('?') ? '&' : '?';
    const r = await fetch(`${BASE}${path}${sep}api_key=${encodeURIComponent(key)}`);
    if (!r.ok) throw new Error(`NPS ${r.status}`);
    const j = await r.json();
    if (cache) await set(ck, { data: j.data, at: Date.now() }, cache).catch(() => {});
    return { data: j.data, cachedAt: Date.now(), stale: false };
  } catch (e) {
    if (hit) return { data: hit.data, cachedAt: hit.at, stale: true };
    throw e;
  }
}

export interface NpsPark {
  fullName: string;
  description: string;
  url: string;
  weatherInfo: string;
  entranceFees: { cost: string; title: string; description: string }[];
  operatingHours: { name: string; description: string }[];
  images: { url: string; title: string; altText: string; credit: string }[];
  directionsInfo: string;
}
export interface NpsAlert { id: string; title: string; description: string; category: string; url: string; lastIndexedDate: string }
export interface NpsCampground { id: string; name: string; description: string; reservationUrl: string; numberOfSitesReservable: string; numberOfSitesFirstComeFirstServe: string }
export interface NpsThing { id: string; title: string; shortDescription: string; url: string; duration: string; activities: { name: string }[] }

export const getParkInfo = (code: string, key: string) => fetchCached<NpsPark[]>(`/parks?parkCode=${code}`, key);
export const getAlerts = (code: string, key: string) => fetchCached<NpsAlert[]>(`/alerts?parkCode=${code}&limit=20`, key);
export const getCampgrounds = (code: string, key: string) => fetchCached<NpsCampground[]>(`/campgrounds?parkCode=${code}&limit=30`, key);
export const getThingsToDo = (code: string, key: string) => fetchCached<NpsThing[]>(`/thingstodo?parkCode=${code}&limit=40`, key);
