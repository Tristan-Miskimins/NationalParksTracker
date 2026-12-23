import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useStore } from '../lib/store';
import { posterDataUrl } from '../lib/poster';
import { placeById } from '../data/places';

/* ---------------- icons ---------------- */
const I = (d: ReactNode) => (p: { size?: number }) => (
  <svg width={p.size || 22} height={p.size || 22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
export const Icon = {
  map: I(<><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" /></>),
  list: I(<><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="3.5" cy="6" r="1" /><circle cx="3.5" cy="12" r="1" /><circle cx="3.5" cy="18" r="1" /></>),
  passport: I(<><rect x="5" y="2.5" width="14" height="19" rx="2" /><circle cx="12" cy="10" r="3.5" /><path d="M9 16.5h6" /></>),
  compass: I(<><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></>),
  tree: I(<><path d="M12 3 6.5 10.5H9L5 17h14l-4-6.5h2.5L12 3Z" /><path d="M12 17v4" /></>),
  user: I(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>),
  back: I(<path d="M15 5 8 12l7 7" />),
  share: I(<><path d="M12 15V3M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>),
  plus: I(<path d="M12 5v14M5 12h14" />),
  search: I(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>),
  heart: I(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />),
  heartFill: (p: { size?: number }) => <svg width={p.size || 22} height={p.size || 22} viewBox="0 0 24 24" fill="var(--rust)" stroke="var(--rust)" strokeWidth={1.8}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>,
  edit: I(<><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></>),
  route: I(<><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5" /></>),
  x: I(<path d="M6 6l12 12M18 6 6 18" />),
};

/* ---------------- toast ---------------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(null), 2400); return () => clearTimeout(t); } }, [msg]);
  return <ToastCtx.Provider value={setMsg}>{children}{msg && <div className="toast">{msg}</div>}</ToastCtx.Provider>;
}
export const useToast = () => useContext(ToastCtx);

/* ---------------- modal ---------------- */
export function Modal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

/* ---------------- park imagery ---------------- */
/** Cover photo for a park: chosen cover on the latest visit, else latest photo, else the generated poster. */
export function useParkCover(parkId: string) {
  const { visitsByPark, allPhotos: photos } = useStore();
  return useMemo(() => {
    const vs = visitsByPark[parkId] || [];
    const byId = Object.fromEntries(photos.map((p) => [p.id, p]));
    for (const v of [...vs].reverse()) if (v.coverPhotoId && byId[v.coverPhotoId]) return byId[v.coverPhotoId];
    return photos.filter((p) => p.parkId === parkId).sort((a, b) => b.createdAt - a.createdAt)[0];
  }, [visitsByPark, photos, parkId]);
}

export function ParkThumb({ parkId, full }: { parkId: string; full?: boolean }) {
  const cover = useParkCover(parkId);
  const { getPhoto } = useStore();
  const [src, setSrc] = useState<string | undefined>();
  useEffect(() => {
    setSrc(undefined);
    if (full && cover) getPhoto(cover.id).then((d) => d && setSrc(d));
  }, [cover?.id, full]);
  const park = placeById(parkId)!;
  const poster = useMemo(() => posterDataUrl(park, full ? 800 : 200, full ? 600 : 200), [parkId, full]);
  return <img src={src || cover?.thumb || poster} alt={park.name} className={cover ? '' : 'poster'} loading="lazy" />;
}

/* ---------------- tag input ---------------- */
export function TagInput({ value, onChange, suggestions, placeholder }: { value: string[]; onChange: (v: string[]) => void; suggestions: string[]; placeholder?: string }) {
  const [text, setText] = useState('');
  const add = useCallback((t: string) => {
    const s = t.trim();
    if (s && !value.some((v) => v.toLowerCase() === s.toLowerCase())) onChange([...value, s]);
    setText('');
  }, [value, onChange]);
  const sugg = suggestions.filter((s) => !value.includes(s) && s.toLowerCase().includes(text.toLowerCase())).slice(0, 8);
  return (
    <div className="stack">
      {value.length > 0 && (
        <div className="chips">
          {value.map((v) => <button type="button" key={v} className="chip on" onClick={() => onChange(value.filter((x) => x !== v))}>{v}<span className="x">✕</span></button>)}
        </div>
      )}
      <input className="input" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(text); } }}
        onBlur={() => text && add(text)} enterKeyHint="done" />
      {sugg.length > 0 && <div className="chips">{sugg.map((s) => <button type="button" key={s} className="chip" onClick={() => add(s)}>+ {s}</button>)}</div>}
    </div>
  );
}

export function ChipSelect({ options, value, onChange }: { options: { id: string; label: string; icon?: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="chips">
      {options.map((o) => {
        const on = value.includes(o.id);
        return (
          <button type="button" key={o.id} className={`chip ${on ? 'on' : ''}`} onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}>
            {o.icon && <span>{o.icon}</span>}{o.label}
          </button>
        );
      })}
    </div>
  );
}

export function fmtDate(d?: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!d) return '';
  return new Date(d + 'T12:00').toLocaleDateString('en-US', opts);
}
export function fmtRange(a: string, b?: string) {
  if (!b || b === a) return fmtDate(a);
  const da = new Date(a + 'T12:00'), db = new Date(b + 'T12:00');
  if (da.getFullYear() === db.getFullYear()) {
    if (da.getMonth() === db.getMonth()) return `${fmtDate(a, { month: 'short', day: 'numeric' })}–${db.getDate()}, ${db.getFullYear()}`;
    return `${fmtDate(a, { month: 'short', day: 'numeric' })} – ${fmtDate(b)}`;
  }
  return `${fmtDate(a)} – ${fmtDate(b)}`;
}

export function fmtAcres(a: number) {
  if (a >= 1e6) return `${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${Math.round(a / 1e3)}K`;
  return String(a);
}
