import { geoAlbersUsa, geoMercator, geoPath, type GeoProjection } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
import us from 'us-atlas/states-10m.json';
import type { Place } from '../data/parks';

export const MAP_W = 975;
export const MAP_H = 640;

const topo: any = us;
const allStates: any = feature(topo, topo.objects.states);
const TERRITORY = new Set(['60', '66', '69', '72', '78']);

const albers = geoAlbersUsa().scale(1280).translate([MAP_W / 2 - 5, 300]);
const pathMain = geoPath(albers);

export const mainStates = allStates.features.filter((f: any) => !TERRITORY.has(f.id));
export const statePaths: { id: string; name: string; d: string }[] = mainStates.map((f: any) => ({
  id: f.id, name: f.properties.name, d: pathMain(f) || '',
}));
export const nationPath = pathMain(mesh(topo, topo.objects.nation)) || '';
export const borderPath = pathMain(mesh(topo, topo.objects.states, (a: any, b: any) => a !== b)) || '';

/** Small boxed insets for the two island-territory parks (AlbersUSA already insets AK + HI). */
export interface Inset { id: string; label: string; x: number; y: number; w: number; h: number; proj: GeoProjection; d: string }
function makeInset(fid: string, label: string, x: number, y: number, w: number, h: number, extentPad = 10): Inset {
  const f = allStates.features.find((f: any) => f.id === fid);
  const proj = geoMercator().fitExtent([[x + extentPad, y + extentPad + 8], [x + w - extentPad, y + h - extentPad]], f);
  return { id: fid, label, x, y, w, h, proj, d: geoPath(proj)(f) || '' };
}
export const INSETS: Inset[] = [
  makeInset('60', 'American Samoa', 372, 548, 92, 64, 12),
  makeInset('78', 'Virgin Islands', 868, 548, 92, 64, 14),
];
/** The forest map swaps those for Puerto Rico (El Yunque). */
export const FOREST_INSETS: Inset[] = [makeInset('72', 'Puerto Rico', 868, 548, 92, 64, 12)];

export function projectPark(p: Place): [number, number] {
  if (p.states[0] === 'AS') return INSETS[0].proj([p.lon, p.lat]) as [number, number];
  if (p.states[0] === 'VI') return INSETS[1].proj([p.lon, p.lat]) as [number, number];
  if (p.states[0] === 'PR') return FOREST_INSETS[0].proj([p.lon, p.lat]) as [number, number];
  const xy = albers([p.lon, p.lat]);
  return (xy as [number, number]) || [0, 0];
}

/** Great-circle distance in miles. */
export function miles(a: Place, b: Place) {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Rough driving estimate: straight-line × 1.3 (roads wind). Islands/remote AK can't be driven. */
export function driveEstimate(a: Place, b: Place) {
  return Math.round(miles(a, b) * 1.3);
}

/** Nearest-neighbour ordering starting from the first park, for a sensible trip route. */
export function orderRoute<T extends Place>(parks: T[]): T[] {
  if (parks.length < 3) return parks;
  const rest = parks.slice(1);
  const out = [parks[0]];
  while (rest.length) {
    const last = out[out.length - 1];
    let bi = 0;
    rest.forEach((p, i) => { if (miles(last, p) < miles(last, rest[bi])) bi = i; });
    out.push(rest.splice(bi, 1)[0]);
  }
  return out;
}

/** Five-point star path centered on 0,0. */
export function starPath(r: number, inner = 0.45) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * inner : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`;
  }
  return d + 'Z';
}
