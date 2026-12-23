import type { Place, Terrain } from '../data/parks';

const INKS = ['#e0743a', '#6fb3a8', '#a7c78f', '#86a8dd', '#d690b4', '#e8b84a', '#e85d4a'];

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Tiny emblem drawn per park terrain, centered at 0,0, ~36x22. */
export function Glyph({ terrain, color }: { terrain: Terrain; color: string }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  switch (terrain) {
    case 'desert': return <g {...p}><path d="M0,11V-9M0,-2c-6,0-6-5-6-8M0,3c6,0,6-5,6-9" /><path d="M-16,11H16" /></g>;
    case 'coast': return <g {...p}><path d="M-17,-2c4,-4 8,-4 12,0s8,4 12,0 8,-4 10,-2" /><path d="M-17,5c4,-4 8,-4 12,0s8,4 12,0 8,-4 10,-2" /><circle cx="9" cy="-9" r="3.5" /></g>;
    case 'forest': return <g {...p}><path d="M-10,11V6M-10,-10L-16,6H-4Z" /><path d="M2,11V6M2,-12L-5,6H9Z" /><path d="M13,11V7M13,-5L9,7H17Z" /></g>;
    case 'volcano': return <g {...p}><path d="M-17,11L-5,-5H5L17,11Z" /><path d="M-2,-8c-3,-3 2,-5 0,-9M3,-8c3,-3 -1,-6 2,-9" /></g>;
    case 'cave': return <g {...p}><path d="M-17,11V-2C-17,-12 17,-12 17,-2V11" /><path d="M-8,11V3C-8,-5 8,-5 8,3V11" /></g>;
    case 'canyon': return <g {...p}><path d="M-18,11V-6H-10V-1H-4V11M4,11V-3H10V-9H18V11" /><path d="M-4,8c3,-2 5,2 8,0" /></g>;
    case 'dunes': return <g {...p}><path d="M-18,8c6,-10 12,-10 18,-2 6,-8 12,-8 18,2" /><path d="M-18,11H18" /><circle cx="-8" cy="-9" r="3" /></g>;
    case 'lake': return <g {...p}><path d="M-17,3L-7,-10L0,-2L6,-8L17,3" /><path d="M-15,7H15M-10,11H10" /></g>;
    case 'arctic': return <g {...p}><path d="M-18,11L-6,-10L2,2L8,-6L18,11Z" /><path d="M-9,-5L-6,-3L-3,-6" /></g>;
    case 'island': return <g {...p}><path d="M-2,11c0,-6 2,-14 4,-18M2,-7c-6,-4 -12,-1 -14,2M2,-7c6,-4 12,-1 14,2M2,-7c-2,-5 -8,-6 -10,-5" /><path d="M-17,11c8,-4 26,-4 34,0" /></g>;
    case 'urban': return <g {...p}><path d="M-13,11C-12,-20 12,-20 13,11M-9,11C-8,-13 8,-13 9,11" /></g>;
    case 'wetland': return <g {...p}><path d="M-12,11c0,-8 -2,-14 -4,-18M-4,11c0,-8 1,-14 3,-20M4,11c0,-8 2,-12 6,-16M12,11c0,-6 1,-9 4,-12" /><path d="M-18,11H18" /></g>;
    case 'mountain':
    default: return <g {...p}><path d="M-18,11L-6,-9L0,0L6,-11L18,11Z" /><path d="M-9,-4L-6,-2L-3,-5M3,-6L6,-4L8,-7" /></g>;
  }
}

interface Props {
  park: Place;
  date?: string; // YYYY-MM-DD of first visit; absent = not collected
  size?: number;
  className?: string;
}

/** A unique ink passport stamp per park: shape, ink colour and tilt are derived from the park id. */
export default function Stamp({ park, date, size = 140, className }: Props) {
  const h = hash(park.id);
  const shape = h % 4; // 0 circle, 1 rounded rect, 2 octagon, 3 oval
  const ink = INKS[(h >>> 3) % INKS.length];
  const rot = ((h >>> 7) % 21) - 10;
  const collected = !!date;
  const color = collected ? ink : 'var(--stamp-empty)';
  const name = park.name.toUpperCase();
  const dateTxt = date ? new Date(date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase() : '— — —';
  const id = `arc-${park.id}`;
  const fs = name.length > 26 ? 4.4 : name.length > 22 ? 6.6 : name.length > 18 ? 8.2 : name.length > 12 ? 9.5 : 11;

  return (
    <svg viewBox="-60 -60 120 120" width={size} height={size} className={`stamp ${collected ? 'stamp-on' : 'stamp-off'} ${className || ''}`}
      style={{ transform: `rotate(${collected ? rot : 0}deg)` }}>
      <defs>
        <path id={id} d="M-40,0 A40,40 0 0 1 40,0" />
        <filter id={`rough-${park.id}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={h % 50} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.3" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed={(h >>> 4) % 50} result="speck" />
          <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.3 1.25" result="mask" />
          <feComposite in="d" in2="mask" operator="in" />
        </filter>
      </defs>
      <g filter={collected ? `url(#rough-${park.id})` : undefined} fill={color} stroke={color} strokeDasharray={collected ? undefined : '3 3'}>
        {shape === 0 && <><circle r="54" fill="none" strokeWidth="3" /><circle r="47" fill="none" strokeWidth="1" /></>}
        {shape === 1 && <><rect x="-54" y="-48" width="108" height="96" rx="10" fill="none" strokeWidth="3" /><rect x="-48" y="-42" width="96" height="84" rx="6" fill="none" strokeWidth="1" /></>}
        {shape === 2 && <><polygon points="-22,-54 22,-54 54,-22 54,22 22,54 -22,54 -54,22 -54,-22" fill="none" strokeWidth="3" /><polygon points="-19,-47 19,-47 47,-19 47,19 19,47 -19,47 -47,19 -47,-19" fill="none" strokeWidth="1" /></>}
        {shape === 3 && <><ellipse rx="56" ry="46" fill="none" strokeWidth="3" /><ellipse rx="49" ry="39" fill="none" strokeWidth="1" /></>}

        <g stroke="none" style={{ fontFamily: 'var(--font-display)', letterSpacing: '0.06em' }}>
          {shape === 0 ? (
            <text fontSize={fs} fontWeight={600} textAnchor="middle"><textPath href={`#${id}`} startOffset="50%">{name}</textPath></text>
          ) : (
            <text y={-26} fontSize={fs} fontWeight={600} textAnchor="middle">{name}</text>
          )}
          <text y={shape === 0 ? 26 : 24} fontSize="6.2" textAnchor="middle" letterSpacing="0.2em">{park.kind === 'forest' ? 'NATIONAL FOREST' : 'NATIONAL PARK'}</text>
          <text y={shape === 0 ? 36 : 34} fontSize="7" textAnchor="middle" fontWeight={600}>{dateTxt}</text>
        </g>
        <g transform="translate(0,2)"><Glyph terrain={park.terrain[0]} color={color} /></g>
        <g stroke="none" fontSize="6" style={{ fontFamily: 'var(--font-display)' }}>
          <text x={shape === 0 ? -44 : -40} y={4} textAnchor="middle">★</text>
          <text x={shape === 0 ? 44 : 40} y={4} textAnchor="middle">★</text>
        </g>
      </g>
    </svg>
  );
}
