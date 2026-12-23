import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FORESTS, isForestId } from '../data/forests';
import { PARKS } from '../data/parks';
import { placeById, placePath } from '../data/places';
import { CATEGORY_HINTS, SEASONS, WEATHER, WILDLIFE, WOULD_RETURN, seasonFor } from '../data/constants';
import { uid, useStore, visitScore } from '../lib/store';
import { makeFull, makeThumb } from '../lib/images';
import { newlyEarned, type BadgeDef } from '../lib/stats';
import type { PhotoMeta, Visit } from '../lib/types';
import StarRating, { fmtScore } from '../components/StarRating';
import Celebration from '../components/Celebration';
import { ChipSelect, Icon, Modal, TagInput, useToast } from '../components/ui';

const today = () => new Date().toISOString().slice(0, 10);

export default function VisitEditor() {
  const { id = '', vid } = useParams();
  const park = placeById(id);
  const forest = isForestId(id);
  const s = useStore();
  const visitedIds = forest ? s.visitedForestIds : s.visitedIds;
  const nav = useNavigate();
  const toast = useToast();
  const existing = vid ? s.visitsByPark[id]?.find((v) => v.id === vid) : undefined;

  const [v, setV] = useState<Visit>(() => existing ? { ...existing } : {
    id: uid(), parkId: id, start: today(), end: today(), ratings: {}, review: '', wouldReturn: '',
    companions: [], season: seasonFor(today()), weather: [], wildlife: [], createdAt: Date.now(), updatedAt: Date.now(),
  });
  const [pending, setPending] = useState<{ meta: PhotoMeta; full: string }[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(0);
  const [celebrate, setCelebrate] = useState<{ badges: BadgeDef[] } | null>(null);
  const [addingCat, setAddingCat] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Visit>(k: K, val: Visit[K]) => setV((o) => ({ ...o, [k]: val }));
  const score = visitScore(v);

  const companionSugg = useMemo(() => [...new Set([...s.visits, ...s.forestVisits].flatMap((x) => x.companions || []))], [s.visits, s.forestVisits]);
  const wildlifeOpts = useMemo(() => [...WILDLIFE, ...s.settings.customWildlife.map((w) => ({ id: w, label: w, icon: '🐾' }))], [s.settings.customWildlife]);
  const photos = [
    ...s.allPhotos.filter((p) => p.visitId === v.id && !removed.includes(p.id)),
    ...pending.map((p) => p.meta),
  ];

  if (!park) return <div className="page empty">Not found.</div>;

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const arr = [...files];
    setProcessing((n) => n + arr.length);
    for (const f of arr) {
      try {
        const [full, thumb] = await Promise.all([makeFull(f), makeThumb(f)]);
        const meta: PhotoMeta = { id: uid(), parkId: id, visitId: v.id, thumb, createdAt: Date.now() };
        setPending((p) => [...p, { meta, full }]);
        setV((o) => (o.coverPhotoId ? o : { ...o, coverPhotoId: meta.id }));
      } catch {
        toast('Couldn’t read that photo');
      }
      setProcessing((n) => n - 1);
    }
  };

  const save = async () => {
    if (!v.start) return toast('Add the date you visited');
    setBusy(true);
    const wasVisited = visitedIds.has(id) && !(existing && s.visitsByPark[id]?.length === 1 && s.visitsByPark[id][0].id === v.id);
    const before = s.visits.filter((x) => x.id !== v.id);
    const end = v.end && v.end >= v.start ? v.end : v.start;
    const final: Visit = { ...v, end, coverPhotoId: v.coverPhotoId && !removed.includes(v.coverPhotoId) ? v.coverPhotoId : photos[0]?.id };
    for (const pid of removed) await s.deletePhoto(pid);
    for (const p of pending) await s.addPhoto(p.meta, p.full);
    await s.saveVisit(final);
    // Badges are for national parks only.
    const badges = forest ? [] : newlyEarned(existing ? s.visits : before, [...before, final]);
    setBusy(false);
    if (!existing && !wasVisited) {
      setCelebrate({ badges });
    } else {
      if (badges.length) toast(`Badge unlocked: ${badges.map((b) => `${b.icon} ${b.name}`).join(', ')}`);
      else toast(existing ? 'Visit updated' : 'Visit logged');
      nav(placePath(id), { replace: true });
    }
  };

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 16 }}>
        <button className="icon-btn" aria-label="Back" onClick={() => nav(-1)}><Icon.back size={18} /></button>
        <div className="grow">
          <div className="eyebrow">{existing ? 'Edit visit' : visitedIds.has(id) ? 'Log another visit' : 'Check it off'}</div>
          <h2>{park.name}</h2>
        </div>
      </div>

      <div className="stack">
        <div className="row" style={{ gap: 8 }}>
          <div className="field grow">
            <label>Arrived</label>
            <input type="date" className="input" value={v.start} max={today()}
              onChange={(e) => setV((o) => ({ ...o, start: e.target.value, end: o.end < e.target.value ? e.target.value : o.end, season: seasonFor(e.target.value) || o.season }))} />
          </div>
          <div className="field grow">
            <label>Left</label>
            <input type="date" className="input" value={v.end} min={v.start} onChange={(e) => set('end', e.target.value)} />
          </div>
        </div>

        <div className="field">
          <label>Season</label>
          <div className="seg">
            {SEASONS.map((x) => <button type="button" key={x} className={v.season === x ? 'on' : ''} onClick={() => set('season', x)}>{x}</button>)}
          </div>
        </div>
      </div>

      <div className="section">
        <div className="overall">
          <div>
            <div className="eyebrow" style={{ color: 'var(--gold)' }}>Overall</div>
            <div className="small muted">Average of the categories you rate</div>
          </div>
          <div className="center">
            <div className="num">{fmtScore(score)}</div>
            <StarRating value={score} size={13} />
          </div>
        </div>
        <div className="card" style={{ marginTop: 8, paddingTop: 4, paddingBottom: 4 }}>
          {s.categories.map((c) => {
            const val = v.ratings[c.id];
            return (
              <div key={c.id} className={`rate-row ${val ? '' : 'skipped'}`}>
                <div>
                  <div className="label">{c.icon} {c.label}</div>
                  {CATEGORY_HINTS[c.id] && <div className="hint">{CATEGORY_HINTS[c.id]}</div>}
                  {!val && <div className="hint">Skipped · tap stars to rate</div>}
                </div>
                <div className="ctrl">
                  <StarRating value={val} size={24} onChange={(n) => set('ratings', { ...v.ratings, [c.id]: n })} />
                  {val ? (
                    <button type="button" className="skip" onClick={() => { const r = { ...v.ratings }; delete r[c.id]; set('ratings', r); }}>N/A</button>
                  ) : <span style={{ width: 36 }} />}
                </div>
              </div>
            );
          })}
        </div>
        <button type="button" className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setAddingCat(true)}><Icon.plus size={14} /> Add a custom category</button>
      </div>

      <div className="section">
        <h3>Would you return?</h3>
        <div className="chips">
          {WOULD_RETURN.map((w) => (
            <button type="button" key={w.id} className={`chip ${v.wouldReturn === w.id ? 'on' : ''}`} onClick={() => set('wouldReturn', v.wouldReturn === w.id ? '' : w.id)}>{w.icon} {w.label}</button>
          ))}
        </div>
      </div>

      <div className="section">
        <h3>Review</h3>
        <textarea className="textarea" placeholder={`What made this ${forest ? 'forest' : 'park'} special? Best moment, tips for next time…`} value={v.review} onChange={(e) => set('review', e.target.value)} />
      </div>

      <div className="section">
        <h3>Photos</h3>
        <div className="photo-grid">
          {photos.map((p) => (
            <div key={p.id} className="ph">
              <img src={p.thumb} alt="" />
              {v.coverPhotoId === p.id && <span className="pill gold cover-tag">Cover</span>}
              <div className="ph-actions">
                {v.coverPhotoId !== p.id && <button type="button" title="Make cover" onClick={() => set('coverPhotoId', p.id)}>★</button>}
                <button type="button" title="Remove" onClick={() => {
                  if (pending.some((x) => x.meta.id === p.id)) setPending((x) => x.filter((y) => y.meta.id !== p.id));
                  else setRemoved((r) => [...r, p.id]);
                  if (v.coverPhotoId === p.id) set('coverPhotoId', undefined);
                }}>✕</button>
              </div>
            </div>
          ))}
          {Array.from({ length: processing }).map((_, i) => <div key={'p' + i} className="add-photo">…</div>)}
          <button type="button" className="add-photo" onClick={() => fileRef.current?.click()} style={{ background: 'transparent' }}>
            <div><Icon.plus size={22} /><div>Add photos</div></div>
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      <div className="section">
        <h3>Who were you with?</h3>
        <TagInput value={v.companions} onChange={(x) => set('companions', x)} suggestions={companionSugg} placeholder="Add a name, then press enter" />
      </div>

      <div className="section">
        <h3>Weather</h3>
        <ChipSelect options={WEATHER} value={v.weather} onChange={(x) => set('weather', x)} />
      </div>

      <div className="section">
        <h3>Wildlife spotted</h3>
        <ChipSelect options={wildlifeOpts} value={v.wildlife} onChange={(x) => set('wildlife', x)} />
        <div style={{ marginTop: 10 }}>
          <input className="input" placeholder="+ Something else (e.g. Gila monster)" enterKeyHint="done"
            onKeyDown={(e) => {
              const t = (e.target as HTMLInputElement).value.trim();
              if (e.key === 'Enter' && t) {
                if (!s.settings.customWildlife.includes(t)) s.updateSettings({ customWildlife: [...s.settings.customWildlife, t] });
                set('wildlife', [...new Set([...v.wildlife, t])]);
                (e.target as HTMLInputElement).value = '';
              }
            }} />
        </div>
      </div>

      <div className="sticky-save">
        <button className="btn primary block" style={{ padding: 15, fontSize: 16, boxShadow: '0 10px 30px rgba(0,0,0,.45)' }} disabled={busy || processing > 0} onClick={save}>
          {busy ? 'Saving…' : processing ? 'Processing photos…' : existing ? 'Save changes' : visitedIds.has(id) ? 'Log visit' : '★ Stamp my passport'}
        </button>
      </div>
      {existing && (
        <button className="btn danger block" style={{ marginTop: 12 }} onClick={() => setConfirmDel(true)}>Delete this visit</button>
      )}

      {confirmDel && (
        <Modal onClose={() => setConfirmDel(false)}>
          <h2>Delete visit?</h2>
          <p className="muted">This removes the ratings, review and {photos.length} photo{photos.length === 1 ? '' : 's'} for this visit. This can’t be undone.</p>
          <div className="row">
            <button className="btn grow" onClick={() => setConfirmDel(false)}>Cancel</button>
            <button className="btn danger grow" onClick={async () => { await s.deleteVisit(v.id); toast('Visit deleted'); nav(placePath(id), { replace: true }); }}>Delete</button>
          </div>
        </Modal>
      )}
      {addingCat && <AddCategory onClose={() => setAddingCat(false)} />}
      {celebrate && (
        <Celebration park={park} date={v.start} count={new Set([...visitedIds, id]).size} total={forest ? FORESTS.length : PARKS.length} badges={celebrate.badges}
          onClose={() => nav(placePath(id), { replace: true })} />
      )}
    </div>
  );
}

export function AddCategory({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [label, setLabel] = useState('');
  const [icon, setIcon] = useState('⭐');
  const ICONS = ['⭐', '🚗', '🌊', '🍔', '🛶', '🧗', '📸', '🌸', '🏛️', '🎣', '🚴', '🐟', '❄️', '🔥', '🧭', '🎒'];
  return (
    <Modal onClose={onClose}>
      <h2>New category</h2>
      <p className="muted small">It’ll appear on every review from now on. Manage categories in Settings.</p>
      <div className="field"><label>Name</label><input className="input" autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Scenic drives" /></div>
      <div className="chips" style={{ marginTop: 12 }}>
        {ICONS.map((i) => <button key={i} className={`chip ${icon === i ? 'on' : ''}`} onClick={() => setIcon(i)}>{i}</button>)}
      </div>
      <button className="btn primary block" style={{ marginTop: 16 }} disabled={!label.trim()} onClick={async () => {
        const idv = 'c_' + label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.random().toString(36).slice(2, 5);
        await s.updateSettings({ customCategories: [...s.settings.customCategories, { id: idv, label: label.trim(), icon }] });
        onClose();
      }}>Add category</button>
    </Modal>
  );
}
