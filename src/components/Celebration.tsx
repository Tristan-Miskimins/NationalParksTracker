import { useEffect, useRef } from 'react';
import Stamp from './Stamp';
import type { Place } from '../data/parks';
import type { BadgeDef } from '../lib/stats';

const COLORS = ['#f2b84b', '#e0743a', '#f3ead7', '#8fc1b5', '#e85d4a', '#ffd88a'];

function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { c.width = innerWidth * dpr; c.height = innerHeight * dpr; };
    resize();
    type P = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; trail?: boolean; tx?: number };
    const parts: P[] = [];
    const rockets: P[] = [];
    let raf = 0;
    let t0 = performance.now();
    let launched = 0;
    const W = () => c.width, H = () => c.height;

    const launch = () => {
      const x = W() * (0.15 + Math.random() * 0.7);
      rockets.push({ x, y: H(), vx: (Math.random() - 0.5) * 2 * dpr, vy: -(9 + Math.random() * 4) * dpr, life: 0, max: 0, color: COLORS[(Math.random() * COLORS.length) | 0], tx: H() * (0.15 + Math.random() * 0.3) });
      launched++;
    };
    const burst = (x: number, y: number, color: string) => {
      const n = 70 + ((Math.random() * 40) | 0);
      const alt = COLORS[(Math.random() * COLORS.length) | 0];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = (2 + Math.random() * 4.5) * dpr;
        parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 55 + Math.random() * 35, color: Math.random() < 0.3 ? alt : color, trail: Math.random() < 0.5 });
      }
    };

    const tick = (now: number) => {
      const el = now - t0;
      if (launched < 9 && el > launched * 320) launch();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 0, W(), H());
      ctx.globalCompositeOperation = 'lighter';
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx; r.y += r.vy; r.vy += 0.12 * dpr;
        ctx.fillStyle = '#ffe2a8';
        ctx.beginPath(); ctx.arc(r.x, r.y, 2 * dpr, 0, 7); ctx.fill();
        if (r.y <= r.tx! || r.vy >= 0) { burst(r.x, r.y, r.color); rockets.splice(i, 1); }
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.x += p.vx; p.y += p.vy; p.vx *= 0.975; p.vy = p.vy * 0.975 + 0.06 * dpr; p.life++;
        const a = 1 - p.life / p.max;
        if (a <= 0) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, (p.trail ? 1.6 : 2.2) * dpr, 0, 7); ctx.fill();
        if (p.trail && Math.random() < 0.3) { ctx.globalAlpha = a * 0.6; ctx.fillRect(p.x - p.vx * 2, p.y - p.vy * 2, dpr, dpr); }
      }
      ctx.globalAlpha = 1;
      if (el < 6500 || parts.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    addEventListener('resize', resize);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} className="fireworks" />;
}

interface Props {
  park: Place;
  date: string;
  count: number;
  total: number;
  badges: BadgeDef[];
  onClose: () => void;
}

export default function Celebration({ park, date, count, total, badges, onClose }: Props) {
  useEffect(() => { navigator.vibrate?.([30, 60, 30]); }, []);
  return (
    <div className="celebrate" onClick={onClose}>
      <Fireworks />
      <div className="celebrate-body">
        <div className="eyebrow">New stamp collected</div>
        <div className="stamp-slam"><Stamp park={park} date={date} size={210} /></div>
        <h2 className="display">{park.name}</h2>
        <div className="celebrate-count"><b>{count}</b> / {total} {park.kind === 'forest' ? 'forests' : 'parks'}</div>
        <div className="progress"><div style={{ width: `${(count / total) * 100}%` }} /></div>
        {badges.length > 0 && (
          <div className="celebrate-badges">
            <div className="eyebrow">Badge{badges.length > 1 ? 's' : ''} unlocked</div>
            {badges.map((b) => <div key={b.id} className="badge-pill"><span>{b.icon}</span>{b.name}</div>)}
          </div>
        )}
        <div className="muted small">Tap anywhere to continue</div>
      </div>
    </div>
  );
}
