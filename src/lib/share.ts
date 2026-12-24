import type { Place } from '../data/parks';
import type { Category } from '../data/constants';
import { posterDataUrl } from './poster';
import { loadImage } from './images';
import { download } from './ics';

const W = 1080, H = 1350;
const C = { ink: '#121b17', ink2: '#1b2822', cream: '#f3ead7', dim: '#b9b09a', gold: '#f2b84b', rust: '#e0743a', line: '#2c3b33' };
const DISPLAY = '"Oswald Variable", Oswald, "Arial Narrow", Impact, sans-serif';
const BODY = '"Inter Variable", Inter, system-ui, sans-serif';

function canvas() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, H);
  return { c, ctx };
}

function grain(ctx: CanvasRenderingContext2D) {
  const img = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: number) {
  const path = new Path2D();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    path[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  path.closePath();
  ctx.fillStyle = 'rgba(243,234,215,0.18)';
  ctx.fill(path);
  if (fill > 0) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x - r, y - r, 2 * r * fill, 2 * r); ctx.clip();
    ctx.fillStyle = C.gold; ctx.fill(path);
    ctx.restore();
  }
}
function stars(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, v: number) {
  for (let i = 0; i < 5; i++) star(ctx, x + i * r * 2.3, y, r, Math.max(0, Math.min(1, v - i)));
}

function cover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight = 600, family = DISPLAY) {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${family}`; s -= 4; } while (ctx.measureText(text).width > maxW && s > 20);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines: number) {
  const words = text.split(/\s+/);
  let line = '', lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      if (lines === maxLines - 1) { ctx.fillText(line + '…', x, y); return y + lh; }
      ctx.fillText(line, x, y); y += lh; lines++; line = words[i];
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}

function footer(ctx: CanvasRenderingContext2D, count: number, total = 63, noun = 'PARKS') {
  ctx.strokeStyle = C.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(72, H - 110); ctx.lineTo(W - 72, H - 110); ctx.stroke();
  ctx.fillStyle = C.dim;
  ctx.font = `500 28px ${DISPLAY}`;
  ctx.letterSpacing = '6px';
  ctx.textAlign = 'left';
  ctx.fillText('★  PARK PASSPORT', 72, H - 58);
  ctx.textAlign = 'right';
  ctx.fillText(`${count} / ${total} ${noun}`, W - 72, H - 58);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

/** Serialize an on-screen SVG (resolving CSS variables) to an image for drawing on canvas. */
export async function svgElementToImage(svg: SVGSVGElement, w: number, h: number) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  clone.style.transform = '';
  clone.querySelectorAll('rect[filter]').forEach((n) => n.remove()); // grain overlay: solid black without its filter
  clone.querySelectorAll('[filter]').forEach((n) => n.removeAttribute('filter'));
  const cs = getComputedStyle(document.documentElement);
  let s = new XMLSerializer().serializeToString(clone);
  s = s.replace(/var\((--[\w-]+)\)/g, (_, v) => cs.getPropertyValue(v).trim().replace(/"/g, "'") || '#888');
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s));
}

export interface ParkCardInput {
  park: Place;
  photo?: string;
  score: number | null;
  ratings: { cat: Category; v: number }[];
  dates: string;
  review?: string;
  count: number;
  total?: number; // defaults to the 63 parks
  stampSvg?: SVGSVGElement | null;
}

export async function parkCard(i: ParkCardInput) {
  await document.fonts.ready;
  const { c, ctx } = canvas();
  const imgH = 760;
  const img = await loadImage(i.photo || posterDataUrl(i.park, 1080, 760));
  cover(ctx, img, 0, 0, W, imgH);
  const g = ctx.createLinearGradient(0, imgH - 380, 0, imgH);
  g.addColorStop(0, 'rgba(18,27,23,0)'); g.addColorStop(1, C.ink);
  ctx.fillStyle = g; ctx.fillRect(0, imgH - 380, W, 380);

  if (i.stampSvg) {
    const st = await svgElementToImage(i.stampSvg, 240, 240);
    ctx.save(); ctx.translate(W - 170, 170); ctx.rotate(-0.15); ctx.globalAlpha = 0.95;
    ctx.drawImage(st, -120, -120, 240, 240); ctx.restore();
  }

  let y = imgH - 40;
  ctx.fillStyle = C.rust;
  ctx.font = `600 30px ${DISPLAY}`;
  ctx.letterSpacing = '8px';
  ctx.fillText(`${i.park.states.join(' · ')}  ·  EST. ${i.park.est}`, 72, y - 118);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = C.cream;
  fitText(ctx, i.park.name.toUpperCase(), W - 144, 120);
  ctx.fillText(i.park.name.toUpperCase(), 72, y);
  y += 30;

  if (i.score != null) {
    stars(ctx, 96, y + 48, 26, i.score);
    ctx.fillStyle = C.cream;
    ctx.font = `600 56px ${DISPLAY}`;
    ctx.fillText(i.score.toFixed(1), 380, y + 68);
  }
  ctx.fillStyle = C.dim;
  ctx.font = `500 30px ${BODY}`;
  ctx.textAlign = 'right';
  ctx.fillText(i.dates, W - 72, y + 62);
  ctx.textAlign = 'left';
  y += 120;

  const rows = i.ratings.slice(0, 6);
  const colW = (W - 144 - 40) / 2;
  rows.forEach((r, k) => {
    const x = 72 + (k % 2) * (colW + 40);
    const yy = y + Math.floor(k / 2) * 74;
    ctx.fillStyle = C.cream;
    ctx.font = `500 28px ${BODY}`;
    ctx.fillText(`${r.cat.icon}  ${r.cat.label}`, x, yy);
    ctx.fillStyle = C.gold;
    ctx.font = `600 28px ${DISPLAY}`;
    ctx.textAlign = 'right'; ctx.fillText(r.v.toFixed(1), x + colW, yy); ctx.textAlign = 'left';
    ctx.fillStyle = C.line; ctx.fillRect(x, yy + 16, colW, 8);
    ctx.fillStyle = C.gold; ctx.fillRect(x, yy + 16, colW * (r.v / 5), 8);
  });
  y += Math.ceil(rows.length / 2) * 74 + 20;

  if (i.review && y < H - 200) {
    ctx.fillStyle = C.cream;
    ctx.font = `italic 400 32px ${BODY}`;
    wrap(ctx, `“${i.review.trim()}”`, 72, y + 20, W - 144, 44, Math.max(1, Math.floor((H - 160 - y) / 44)));
  }
  footer(ctx, i.count, i.total, i.park.kind === 'forest' ? 'FORESTS' : 'PARKS');
  grain(ctx);
  return c;
}

export async function progressCard(mapSvg: SVGSVGElement, count: number, subtitle: string, total = 63, noun = 'PARKS') {
  await document.fonts.ready;
  const { c, ctx } = canvas();
  ctx.fillStyle = C.rust;
  ctx.font = `600 32px ${DISPLAY}`;
  ctx.letterSpacing = '10px';
  ctx.fillText(`MY NATIONAL ${noun}`, 72, 140);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = C.cream;
  ctx.font = `700 230px ${DISPLAY}`;
  ctx.fillText(String(count), 60, 360);
  const w = ctx.measureText(String(count)).width;
  ctx.fillStyle = C.dim;
  ctx.font = `500 80px ${DISPLAY}`;
  ctx.fillText(`/ ${total}`, 60 + w + 20, 360);
  ctx.fillStyle = C.line; ctx.fillRect(72, 410, W - 144, 16);
  ctx.fillStyle = C.gold; ctx.fillRect(72, 410, (W - 144) * (count / total), 16);
  ctx.fillStyle = C.dim;
  ctx.font = `500 32px ${BODY}`;
  ctx.fillText(subtitle, 72, 490);
  const map = await svgElementToImage(mapSvg, 975 * 2, 640 * 2);
  ctx.drawImage(map, 30, 540, W - 60, (W - 60) * (640 / 975));
  footer(ctx, count, total, noun);
  grain(ctx);
  return c;
}

export interface YearCardInput {
  year: string;
  stats: { label: string; value: string }[];
  topPark?: string;
  topScore?: number | null;
  mapSvg?: SVGSVGElement | null;
  count: number;
}

export async function yearCard(i: YearCardInput) {
  await document.fonts.ready;
  const { c, ctx } = canvas();
  const g = ctx.createLinearGradient(0, 0, 0, 520);
  g.addColorStop(0, '#2a3a30'); g.addColorStop(1, C.ink);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 520);
  ctx.fillStyle = C.rust;
  ctx.font = `600 32px ${DISPLAY}`;
  ctx.letterSpacing = '10px';
  ctx.fillText('YEAR IN PARKS', 72, 130);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = C.cream;
  ctx.font = `700 220px ${DISPLAY}`;
  ctx.fillText(i.year, 60, 330);
  const cols = 3, cw = (W - 144) / cols;
  i.stats.slice(0, 6).forEach((s, k) => {
    const x = 72 + (k % cols) * cw;
    const yy = 450 + Math.floor(k / cols) * 125;
    ctx.fillStyle = C.gold;
    ctx.font = `600 66px ${DISPLAY}`;
    ctx.fillText(s.value, x, yy);
    ctx.fillStyle = C.dim;
    ctx.font = `500 24px ${BODY}`;
    ctx.fillText(s.label.toUpperCase(), x, yy + 36);
  });
  let y = 700;
  if (i.topPark) {
    ctx.fillStyle = C.dim; ctx.font = `500 24px ${BODY}`;
    ctx.fillText('FAVORITE PARK', 72, y);
    ctx.fillStyle = C.cream; fitText(ctx, i.topPark.toUpperCase(), 600, 52);
    ctx.fillText(i.topPark.toUpperCase(), 72, y + 58);
    if (i.topScore != null) stars(ctx, 740, y + 38, 20, i.topScore);
    y += 90;
  }
  if (i.mapSvg) {
    const mw = W - 220, mh = mw * (640 / 975);
    const map = await svgElementToImage(i.mapSvg, 975 * 2, 640 * 2);
    ctx.drawImage(map, (W - mw) / 2, Math.min(y + 10, H - 120 - mh), mw, mh);
  }
  footer(ctx, i.count);
  grain(ctx);
  return c;
}

/** Share via the phone's share sheet (Messages, Instagram, etc.), falling back to a download. */
export async function shareCanvas(c: HTMLCanvasElement, name: string, title: string) {
  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
  const file = new File([blob], `${name}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; } catch (e: any) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  download(blob, `${name}.png`);
  return 'downloaded';
}
