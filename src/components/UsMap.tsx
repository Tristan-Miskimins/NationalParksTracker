import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { PARKS, type Place } from '../data/parks';
import { FOREST_INSETS, INSETS, MAP_H, MAP_W, borderPath, nationPath, projectPark, starPath, statePaths } from '../lib/geo';

interface Props {
  visited: Set<string>;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  places?: Place[];        // what to plot; defaults to the national parks
  route?: Place[];          // ordered parks to connect
  wish?: Set<string>;      // parks on this year's wishlist
  highlight?: Set<string>; // if set, only these parks are emphasized
  interactive?: boolean;
  showUnvisited?: boolean;
  id?: string;
  className?: string;
}

const STAR_OUT = starPath(12);
const STAR_SM = starPath(9);

export default function UsMap({ places = PARKS, visited, selectedId, onSelect, route, wish, highlight, interactive = true, showUnvisited = true, id, className }: Props) {
  const [t, setT] = useState({ k: 1, x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; k: number; moved: boolean } | null>(null);

  const pts = useMemo(() => Object.fromEntries(places.map((p) => [p.id, projectPark(p)])), [places]);
  const forests = places[0]?.kind === 'forest';
  const insets = forests ? FOREST_INSETS : INSETS;
  const routeD = route && route.length > 1 ? 'M' + route.map((p) => pts[p.id].join(',')).join('L') : '';

  // ---- pan / pinch zoom -------------------------------------------------
  const toSvg = (dx: number, dy: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return [(dx * MAP_W) / r.width, (dy * MAP_H) / r.height];
  };
  const clamp = (n: { k: number; x: number; y: number }) => {
    const k = Math.min(8, Math.max(1, n.k));
    const minX = MAP_W - MAP_W * k, minY = MAP_H - MAP_H * k;
    return { k, x: Math.min(0, Math.max(minX, n.x)), y: Math.min(0, Math.max(minY, n.y)) };
  };
  const zoomAt = (cx: number, cy: number, factor: number) => setT((o) => {
    const k = Math.min(8, Math.max(1, o.k * factor));
    const f = k / o.k;
    return clamp({ k, x: cx - (cx - o.x) * f, y: cy - (cy - o.y) * f });
  });
  const svgPoint = (clientX: number, clientY: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    return [((clientX - r.left) * MAP_W) / r.width, ((clientY - r.top) * MAP_H) / r.height];
  };
  const onDown = (e: RPointerEvent) => {
    if (!interactive) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), k: t.k, moved: true };
    } else gesture.current = { dist: 0, k: t.k, moved: false };
  };
  const onMove = (e: RPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !gesture.current) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const [cx, cy] = svgPoint((a.x + b.x) / 2, (a.y + b.y) / 2);
      const target = gesture.current.k * (dist / gesture.current.dist);
      setT((o) => {
        const f = Math.min(8, Math.max(1, target)) / o.k;
        return clamp({ k: o.k * f, x: cx - (cx - o.x) * f, y: cy - (cy - o.y) * f });
      });
    } else {
      const [dx, dy] = toSvg(cur.x - prev.x, cur.y - prev.y);
      if (Math.abs(dx) + Math.abs(dy) > 1.5) gesture.current.moved = true;
      if (t.k > 1) setT((o) => clamp({ ...o, x: o.x + dx, y: o.y + dy }));
    }
  };
  const onUp = (e: RPointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setTimeout(() => (gesture.current = null), 0);
  };
  const tap = (pid: string | null) => {
    if (gesture.current?.moved) return;
    onSelect?.(pid);
  };

  const s = (forests ? 0.8 : 1) / Math.sqrt(t.k); // stars shrink a bit as you zoom in so clusters separate

  return (
    <div className={`map-wrap ${className || ''}`}>
      <svg
        ref={svgRef}
        id={id}
        viewBox={`0 0 ${MAP_W} ${MAP_H}`}
        className="us-map"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={(e) => { if (!interactive) return; const [cx, cy] = svgPoint(e.clientX, e.clientY); zoomAt(cx, cy, e.deltaY < 0 ? 1.2 : 1 / 1.2); }}
        onDoubleClick={(e) => { if (!interactive) return; const [cx, cy] = svgPoint(e.clientX, e.clientY); zoomAt(cx, cy, 2); }}
        style={{ touchAction: interactive ? 'none' : 'auto' }}
      >
        <defs>
          <linearGradient id="land" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--map-land-top)" />
            <stop offset="1" stopColor="var(--map-land-bottom)" />
          </linearGradient>
          <filter id="grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
            <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0" />
            <feComposite in2="SourceGraphic" operator="in" />
          </filter>
          <radialGradient id="glow">
            <stop offset="0" stopColor="var(--gold)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width={MAP_W} height={MAP_H} fill="var(--map-sea)" onClick={() => tap(null)} />

        <g transform={`translate(${t.x},${t.y}) scale(${t.k})`}>
          {/* offset "print shadow" for a subtle screen-print feel */}
          <path d={nationPath} fill="var(--map-shadow)" transform="translate(3,4)" />
          <g onClick={() => tap(null)}>
            {statePaths.map((st) => <path key={st.id} d={st.d} fill="url(#land)" />)}
          </g>
          <path d={borderPath} fill="none" stroke="var(--map-border)" strokeWidth={0.7 / t.k} />
          <path d={nationPath} fill="none" stroke="var(--map-coast)" strokeWidth={1.2 / t.k} />

          {insets.map((i) => (
            <g key={i.id}>
              <rect x={i.x} y={i.y} width={i.w} height={i.h} rx={6} fill="none" stroke="var(--map-border)" strokeDasharray="3 3" strokeWidth={0.8 / t.k} />
              <text x={i.x + 6} y={i.y + 12} className="inset-label">{i.label}</text>
              <path d={i.d} fill="url(#land)" stroke="var(--map-coast)" strokeWidth={0.6 / t.k} />
            </g>
          ))}

          {routeD && (
            <path key={routeD} d={routeD} className="route-line" fill="none" stroke="var(--rust)" strokeWidth={2 / t.k}
              strokeLinejoin="round" strokeLinecap="round" pathLength={1} />
          )}

          {places.map((p) => {
            const [x, y] = pts[p.id];
            const isV = visited.has(p.id);
            const dim = highlight && !highlight.has(p.id);
            if (!isV && !showUnvisited && !highlight?.has(p.id)) return null;
            const sel = selectedId === p.id;
            const isWish = wish?.has(p.id);
            return (
              <g key={p.id} transform={`translate(${x},${y}) scale(${(sel ? 1.5 : 1) * s})`} className="park-star"
                 opacity={dim ? 0.25 : 1}
                 onClick={(e) => { e.stopPropagation(); tap(p.id); }}>
                <circle r={20} fill="transparent" />
                {isV && <circle r={22} fill="url(#glow)" />}
                <path d={isV ? STAR_OUT : STAR_SM}
                  fill={isV ? 'var(--gold)' : 'var(--map-star-empty)'}
                  stroke={isV ? 'var(--gold-deep)' : isWish ? 'var(--rust)' : 'var(--cream-dim)'}
                  strokeWidth={isV ? 1 : isWish ? 1.8 : forests ? 1.6 : 1.2} strokeLinejoin="round" />
                {sel && <circle r={17} fill="none" stroke="var(--cream)" strokeWidth={1} strokeDasharray="2 2" />}
              </g>
            );
          })}

          {route && route.map((p, i) => {
            const [x, y] = pts[p.id];
            return (
              <g key={p.id + i} transform={`translate(${x + 9 * s},${y - 9 * s}) scale(${s})`} pointerEvents="none">
                <circle r={6.5} fill="var(--ink)" stroke="var(--rust)" strokeWidth={1} />
                <text textAnchor="middle" dy="2.6" className="route-num">{i + 1}</text>
              </g>
            );
          })}
        </g>
        <rect width={MAP_W} height={MAP_H} filter="url(#grain)" pointerEvents="none" />
      </svg>
      {interactive && t.k > 1 && (
        <button className="map-reset" onClick={() => setT({ k: 1, x: 0, y: 0 })}>Reset zoom</button>
      )}
    </div>
  );
}
