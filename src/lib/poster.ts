import { REGION_COLORS, type Place } from '../data/parks';
import { hash } from '../components/Stamp';

/** Seeded PRNG so each park always gets the same poster. */
function rng(seed: number) {
  let s = seed || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function mix(a: string, b: string, t: number) {
  const pa = a.match(/\w\w/g)!.map((x) => parseInt(x, 16));
  const pb = b.match(/\w\w/g)!.map((x) => parseInt(x, 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

type Layer = 'peaks' | 'mesa' | 'dunes' | 'hills' | 'trees' | 'waves' | 'cone';

function ridge(kind: Layer, w: number, base: number, amp: number, r: () => number): string {
  let d = `M0,${base}`;
  const n = kind === 'peaks' ? 7 : kind === 'trees' ? 26 : 5;
  const step = w / n;
  if (kind === 'peaks') {
    for (let i = 0; i <= n; i++) d += ` L${i * step + (r() - 0.5) * step * 0.4},${base - amp * (0.35 + r() * 0.65)} L${i * step + step / 2},${base - amp * r() * 0.3}`;
  } else if (kind === 'mesa') {
    let x = 0;
    while (x < w) {
      const top = base - amp * (0.4 + r() * 0.6);
      const width = step * (0.6 + r());
      d += ` L${x + 12},${top} L${x + width - 12},${top} L${x + width},${base - amp * 0.12}`;
      x += width + step * 0.3 * r();
      d += ` L${x},${base - amp * 0.1}`;
    }
  } else if (kind === 'dunes' || kind === 'hills') {
    for (let i = 0; i <= n; i++) {
      const x = i * step;
      d += ` Q${x + step / 2},${base - amp * (0.5 + r() * 0.5) - (kind === 'hills' ? amp * 0.2 : 0)} ${x + step},${base - amp * r() * 0.25}`;
    }
  } else if (kind === 'trees') {
    for (let i = 0; i <= n; i++) {
      const x = i * step;
      const h = amp * (0.4 + r() * 0.6);
      d += ` L${x + step * 0.5},${base - h} L${x + step},${base - h * 0.15}`;
    }
  } else if (kind === 'waves') {
    for (let i = 0; i <= n * 2; i++) d += ` q${step / 4},${-amp * 0.25} ${step / 2},0`;
  } else if (kind === 'cone') {
    const cx = w * (0.4 + r() * 0.2);
    d += ` L${cx - w * 0.42},${base - amp * 0.1} L${cx - w * 0.07},${base - amp} L${cx + w * 0.07},${base - amp} L${cx + w * 0.42},${base - amp * 0.1}`;
  }
  return d + ` L${w},${base} L${w},9999 L0,9999 Z`;
}

function layersFor(p: Place): Layer[] {
  const t = p.terrain;
  if (t.includes('volcano')) return ['cone', 'hills', t.includes('coast') ? 'waves' : 'trees'];
  if (t.includes('canyon') && t.includes('desert')) return ['mesa', 'mesa', 'dunes'];
  if (t.includes('dunes')) return ['peaks', 'dunes', 'dunes'];
  if (t.includes('desert')) return ['mesa', 'hills', 'dunes'];
  if (t.includes('cave')) return ['hills', 'hills', 'trees'];
  if (t.includes('island') || (t.includes('coast') && !t.includes('mountain'))) return ['hills', 'waves', 'waves'];
  if (t.includes('mountain') || t.includes('arctic')) return ['peaks', 'peaks', 'trees'];
  if (t.includes('urban')) return ['hills', 'hills', 'waves'];
  return ['hills', 'trees', 'trees'];
}

/** A WPA-poster-inspired landscape as an SVG string (no text, so it rasterizes cleanly anywhere). */
export function posterSvg(p: Place, w = 600, h = 400): string {
  const c = REGION_COLORS[p.region];
  const r = rng(hash(p.id));
  const layers = layersFor(p);
  const sunX = w * (0.25 + r() * 0.5), sunY = h * (0.3 + r() * 0.12), sunR = h * 0.13;
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    const a2 = a + Math.PI / 36;
    const R = w * 1.2;
    return `<path d="M${sunX},${sunY} L${sunX + Math.cos(a) * R},${sunY + Math.sin(a) * R} L${sunX + Math.cos(a2) * R},${sunY + Math.sin(a2) * R}Z" fill="#fff" opacity="0.07"/>`;
  }).join('');
  const shades = [mix(c.land, c.sky, 0.55), mix(c.land, c.sky, 0.25), mix(c.land, '#101915', 0.25)];
  const bases = [h * 0.62, h * 0.78, h * 0.92];
  const amps = [h * 0.32, h * 0.24, h * 0.16];
  const hills = layers.map((k, i) => {
    const d = ridge(k, w, bases[i], amps[i], r);
    const snow = k === 'peaks' && i === 0 && (p.terrain.includes('mountain') || p.terrain.includes('arctic'))
      ? `<path d="${d}" fill="${c.accent}" opacity="0.35" clip-path="url(#snow-${p.id})"/>` : '';
    return `<path d="${d}" fill="${shades[i]}"/>${snow}`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky-${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(c.sky, '#ffffff', 0.25)}"/><stop offset="1" stop-color="${c.sky}"/></linearGradient>
    <clipPath id="snow-${p.id}"><rect width="${w}" height="${bases[0] - amps[0] * 0.62}"/></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sky-${p.id})"/>
  ${rays}
  <circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="${c.accent}" opacity="0.9"/>
  ${hills}
</svg>`;
}

export const posterDataUrl = (p: Place, w?: number, h?: number) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(posterSvg(p, w, h));
