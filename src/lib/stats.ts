import { PARKS, PARK_BY_ID, type Region } from '../data/parks';
import { WILDLIFE } from '../data/constants';
import type { Visit } from './types';
import { avg, visitScore } from './store';

interface Snap {
  visits: Visit[];
  byPark: Record<string, Visit[]>;
  parks: Set<string>;
}

function snap(visits: Visit[]): Snap {
  const byPark: Record<string, Visit[]> = {};
  for (const v of visits) (byPark[v.parkId] ||= []).push(v);
  return { visits, byPark, parks: new Set(Object.keys(byPark)) };
}

export interface BadgeDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  progress: (s: Snap) => [number, number];
}

const setOf = (ids: string[]) => (s: Snap): [number, number] => [ids.filter((i) => s.parks.has(i)).length, ids.length];
const countOf = (n: number) => (s: Snap): [number, number] => [Math.min(n, s.parks.size), n];
const byTerrain = (t: string, need: number) => (s: Snap): [number, number] =>
  [Math.min(need, [...s.parks].filter((id) => PARK_BY_ID[id]?.terrain.includes(t as any)).length), need];
const byState = (st: string) => setOf(PARKS.filter((p) => p.states[0] === st).map((p) => p.id));
const species = (s: Snap) => new Set(s.visits.flatMap((v) => v.wildlife || []));
const parksWith = (s: Snap, pred: (v: Visit) => boolean) => new Set(s.visits.filter(pred).map((v) => v.parkId)).size;

export const BADGES: BadgeDef[] = [
  { id: 'first', name: 'First Stamp', icon: '🎟️', desc: 'Visit your first national park', progress: countOf(1) },
  { id: 'five', name: 'Trailhead', icon: '🥾', desc: 'Visit 5 parks', progress: countOf(5) },
  { id: 'ten', name: 'Double Digits', icon: '🔟', desc: 'Visit 10 parks', progress: countOf(10) },
  { id: 'quarter', name: 'Quarter Way', icon: '🧭', desc: 'Visit 16 parks', progress: countOf(16) },
  { id: 'half', name: 'Halfway There', icon: '⛰️', desc: 'Visit 32 parks', progress: countOf(32) },
  { id: 'fifty', name: 'Fifty Stamps', icon: '🎖️', desc: 'Visit 50 parks', progress: countOf(50) },
  { id: 'all', name: 'Completionist', icon: '🏆', desc: 'Visit all 63 national parks', progress: countOf(63) },
  { id: 'mighty5', name: 'Mighty 5', icon: '🏜️', desc: 'Every Utah park: Arches, Bryce, Canyonlands, Capitol Reef, Zion', progress: setOf(['arch', 'brca', 'cany', 'care', 'zion']) },
  { id: 'alaska', name: 'Last Frontier', icon: '🐻', desc: 'All 8 Alaska parks', progress: byState('AK') },
  { id: 'california', name: 'Golden State', icon: '🌉', desc: 'All 9 California parks', progress: setOf(PARKS.filter((p) => p.states.includes('CA')).map((p) => p.id)) },
  { id: 'colorado', name: 'Colorful Colorado', icon: '🏔️', desc: 'All 4 Colorado parks', progress: byState('CO') },
  { id: 'washington', name: 'Evergreen', icon: '🌲', desc: 'All 3 Washington parks', progress: byState('WA') },
  { id: 'florida', name: 'Sunshine Trio', icon: '🐊', desc: 'All 3 Florida parks', progress: byState('FL') },
  { id: 'hawaii', name: 'Aloha', icon: '🌺', desc: 'Both Hawaiʻi parks', progress: byState('HI') },
  { id: 'texas', name: 'Lone Star', icon: '🤠', desc: 'Both Texas parks', progress: byState('TX') },
  { id: 'islands', name: 'Island Hopper', icon: '🏝️', desc: 'American Samoa and the Virgin Islands', progress: setOf(['npsa', 'viis']) },
  { id: 'caves', name: 'Spelunker', icon: '🦇', desc: 'Carlsbad Caverns, Mammoth Cave and Wind Cave', progress: setOf(['cave', 'maca', 'wica']) },
  { id: 'volcano', name: 'Ring of Fire', icon: '🌋', desc: 'Visit 4 volcanic parks', progress: byTerrain('volcano', 4) },
  { id: 'desert', name: 'Desert Rat', icon: '🌵', desc: 'Visit 5 desert parks', progress: byTerrain('desert', 5) },
  { id: 'dunes', name: 'Sand in Your Shoes', icon: '🏖️', desc: 'Visit 3 parks with sand dunes', progress: byTerrain('dunes', 3) },
  { id: 'arctic', name: 'Arctic Circle', icon: '❄️', desc: 'Gates of the Arctic or Kobuk Valley', progress: (s) => [Math.min(1, ['gaar', 'kova'].filter((i) => s.parks.has(i)).length), 1] },
  { id: 'offgrid', name: 'Off the Grid', icon: '📡', desc: 'Visit one of the 5 least-visited parks', progress: (s) => [Math.min(1, ['gaar', 'npsa', 'kova', 'lacl', 'isro'].filter((i) => s.parks.has(i)).length), 1] },
  { id: 'extremes', name: 'Big & Small', icon: '📏', desc: 'Wrangell–St. Elias (largest) and Gateway Arch (smallest)', progress: setOf(['wrst', 'jeff']) },
  { id: 'original', name: 'The Original', icon: '♨️', desc: 'Visit Yellowstone, the first national park', progress: setOf(['yell']) },
  { id: 'coast', name: 'Coast to Coast', icon: '🌊', desc: 'A coastal park on both the Atlantic and Pacific', progress: (s) => {
    const atl = ['acad', 'bisc', 'ever', 'drto'].some((i) => s.parks.has(i));
    const pac = ['olym', 'redw', 'chis', 'kefj', 'glba', 'havo', 'npsa'].some((i) => s.parks.has(i));
    return [+atl + +pac, 2];
  } },
  { id: 'regions', name: 'All Seven Regions', icon: '🗺️', desc: 'One park in every region', progress: (s) => {
    const r = new Set([...s.parks].map((id) => PARK_BY_ID[id]?.region));
    return [r.size, 7];
  } },
  { id: 'states', name: 'State Collector', icon: '📍', desc: 'Parks in 10 different states/territories', progress: (s) => [Math.min(10, new Set([...s.parks].flatMap((id) => PARK_BY_ID[id]?.states || [])).size), 10] },
  { id: 'hopper', name: 'Park Hopper', icon: '🚐', desc: '5 different parks in one calendar year', progress: (s) => {
    const by: Record<string, Set<string>> = {};
    s.visits.forEach((v) => (by[v.start.slice(0, 4)] ||= new Set()).add(v.parkId));
    return [Math.min(5, Math.max(0, ...Object.values(by).map((x) => x.size))), 5];
  } },
  { id: 'seasons', name: 'Four Seasons', icon: '🍂', desc: 'Visit parks in all four seasons', progress: (s) => [new Set(s.visits.map((v) => v.season).filter(Boolean)).size, 4] },
  { id: 'repeat', name: 'Regular', icon: '🔁', desc: 'Visit the same park 3 times', progress: (s) => [Math.min(3, Math.max(0, ...Object.values(s.byPark).map((v) => v.length))), 3] },
  { id: 'critic', name: 'Park Critic', icon: '✍️', desc: 'Write 10 reviews', progress: (s) => [Math.min(10, s.visits.filter((v) => (v.review || '').trim().length > 20).length), 10] },
  { id: 'stargazer', name: 'Stargazer', icon: '🌌', desc: 'Rate the night sky 4.5+ at 3 parks', progress: (s) => [Math.min(3, parksWith(s, (v) => (v.ratings?.nightsky || 0) >= 4.5)), 3] },
  { id: 'fivestar', name: 'Perfect Day', icon: '💯', desc: 'Give a visit a perfect 5.0 overall', progress: (s) => [s.visits.some((v) => (visitScore(v) || 0) >= 5) ? 1 : 0, 1] },
  { id: 'spotter', name: 'Wildlife Spotter', icon: '🔭', desc: 'Spot 10 different species', progress: (s) => [Math.min(10, species(s).size), 10] },
  { id: 'naturalist', name: 'Naturalist', icon: '🦉', desc: 'Spot 25 different species', progress: (s) => [Math.min(25, species(s).size), 25] },
  { id: 'bears', name: 'Bear Country', icon: '🐾', desc: 'See bears in 3 different parks', progress: (s) => [Math.min(3, parksWith(s, (v) => (v.wildlife || []).some((w) => w === 'black-bear' || w === 'grizzly'))), 3] },
];

export interface BadgeStatus { def: BadgeDef; earned: boolean; earnedOn?: string; progress: [number, number] }

/** Replays visits chronologically to find when each badge was earned. */
export function badgeStatus(visits: Visit[]): BadgeStatus[] {
  const sorted = [...visits].sort((a, b) => a.start.localeCompare(b.start));
  const earnedOn: Record<string, string> = {};
  for (let i = 1; i <= sorted.length; i++) {
    const s = snap(sorted.slice(0, i));
    for (const b of BADGES) {
      if (earnedOn[b.id]) continue;
      const [n, t] = b.progress(s);
      if (n >= t) earnedOn[b.id] = sorted[i - 1].start;
    }
  }
  const all = snap(sorted);
  return BADGES.map((def) => ({ def, earned: !!earnedOn[def.id], earnedOn: earnedOn[def.id], progress: def.progress(all) }));
}

export function newlyEarned(before: Visit[], after: Visit[]): BadgeDef[] {
  const a = new Set(badgeStatus(before).filter((b) => b.earned).map((b) => b.def.id));
  return badgeStatus(after).filter((b) => b.earned && !a.has(b.def.id)).map((b) => b.def);
}

const days = (v: Visit) => {
  if (!v.start) return 0;
  const e = v.end && v.end >= v.start ? v.end : v.start;
  return Math.round((+new Date(e) - +new Date(v.start)) / 864e5) + 1;
};

export function yearsWithVisits(visits: Visit[]) {
  return [...new Set(visits.map((v) => v.start.slice(0, 4)))].filter(Boolean).sort().reverse();
}

export function yearReview(visits: Visit[], year: string) {
  const inYear = visits.filter((v) => v.start.startsWith(year)).sort((a, b) => a.start.localeCompare(b.start));
  const before = new Set(visits.filter((v) => v.start < `${year}-01-01`).map((v) => v.parkId));
  const parks = [...new Set(inYear.map((v) => v.parkId))];
  const newParks = parks.filter((p) => !before.has(p));
  const scored = inYear.map((v) => ({ v, s: visitScore(v) })).filter((x) => x.s != null).sort((a, b) => b.s! - a.s!);
  const sp = new Set(inYear.flatMap((v) => v.wildlife || []));
  const comp: Record<string, number> = {};
  inYear.forEach((v) => (v.companions || []).forEach((c) => (comp[c] = (comp[c] || 0) + 1)));
  const topCompanion = Object.entries(comp).sort((a, b) => b[1] - a[1])[0]?.[0];
  const states = new Set(parks.flatMap((p) => PARK_BY_ID[p]?.states || []));
  const regions = new Set(parks.map((p) => PARK_BY_ID[p]?.region)) as Set<Region>;
  const badges = badgeStatus(visits).filter((b) => b.earnedOn?.startsWith(year)).map((b) => b.def);
  const catTotals: Record<string, number[]> = {};
  inYear.forEach((v) => Object.entries(v.ratings || {}).forEach(([k, n]) => (catTotals[k] ||= []).push(n)));
  const bestCat = Object.entries(catTotals).map(([k, arr]) => [k, avg(arr)!] as const).sort((a, b) => b[1] - a[1])[0];
  return {
    year,
    visits: inYear,
    parks,
    newParks,
    days: inYear.reduce((a, v) => a + days(v), 0),
    states,
    regions,
    top: scored[0],
    avgScore: avg(scored.map((x) => x.s)),
    species: [...sp].map((id) => WILDLIFE.find((w) => w.id === id)?.label || id),
    topCompanion,
    badges,
    bestCat,
  };
}

export { days as visitDays };
