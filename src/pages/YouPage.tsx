import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { PARK_BY_ID } from '../data/parks';
import { placeById } from '../data/places';
import { DEFAULT_CATEGORIES } from '../data/constants';
import { useStore, migrateLocalToCloud } from '../lib/store';
import { firebase, getFirebaseConfig, saveFirebaseConfig } from '../lib/firebase';
import { yearReview, yearsWithVisits, visitDays } from '../lib/stats';
import { passIcs, passStatus, download } from '../lib/ics';
import { yearCard } from '../lib/share';
import UsMap from '../components/UsMap';
import ShareModal from '../components/ShareModal';
import Lightbox from '../components/Lightbox';
import StarRating, { fmtScore } from '../components/StarRating';
import { Icon, ParkThumb, fmtDate, useToast } from '../components/ui';
import { AddCategory } from './VisitEditor';
import type { PhotoMeta } from '../lib/types';

export function YouPage() {
  const s = useStore();
  const days = s.visits.reduce((a, v) => a + visitDays(v), 0);
  const species = new Set(s.visits.flatMap((v) => v.wildlife || [])).size;
  const states = new Set([...s.visitedIds].flatMap((id) => PARK_BY_ID[id].states)).size;
  const name = s.settings.displayName || s.user?.displayName || s.user?.email?.split('@')[0];
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{s.backend.kind === 'cloud' ? 'Synced' : 'On this device'}</div>
          <h1>{name ? `${name}’s parks` : 'You'}</h1>
        </div>
        <Link to="/you/settings" className="icon-btn" aria-label="Settings">⚙︎</Link>
      </div>
      <div className="stat-grid">
        <div className="stat"><b>{s.visitedIds.size}</b><span>Parks</span></div>
        <div className="stat"><b>{s.visits.length}</b><span>Visits</span></div>
        <div className="stat"><b>{days}</b><span>Park days</span></div>
        <div className="stat"><b>{states}</b><span>States</span></div>
        <div className="stat"><b>{species}</b><span>Species</span></div>
        <div className="stat"><b>{s.photos.length}</b><span>Photos</span></div>
      </div>
      <div className="list" style={{ marginTop: 18 }}>
        <Link to="/you/year" className="park-row"><div className="thumb" style={{ display: 'grid', placeItems: 'center', fontSize: 26 }}>🎞️</div><div className="grow"><div className="name">Year in review</div><div className="small muted">Your parks, stats and favorites by year</div></div><span className="muted">›</span></Link>
        <Link to="/you/gallery" className="park-row"><div className="thumb" style={{ display: 'grid', placeItems: 'center', fontSize: 26 }}>🖼️</div><div className="grow"><div className="name">Gallery</div><div className="small muted">Every photo from every park and forest</div></div><span className="muted">›</span></Link>
        <Link to="/parks?tab=rank" className="park-row"><div className="thumb" style={{ display: 'grid', placeItems: 'center', fontSize: 26 }}>🏅</div><div className="grow"><div className="name">Rankings</div><div className="small muted">Your parks, best to worst, by any category</div></div><span className="muted">›</span></Link>
        <Link to="/you/settings" className="park-row"><div className="thumb" style={{ display: 'grid', placeItems: 'center', fontSize: 26 }}>⚙️</div><div className="grow"><div className="name">Settings</div><div className="small muted">Account, park pass, categories, data</div></div><span className="muted">›</span></Link>
      </div>
    </div>
  );
}

export function YearReviewPage() {
  const s = useStore();
  const nav = useNavigate();
  const years = yearsWithVisits(s.visits);
  const [year, setYear] = useState(years[0] || String(new Date().getFullYear()));
  const [sharing, setSharing] = useState(false);
  const r = useMemo(() => yearReview(s.visits, year), [s.visits, year]);
  const route = r.visits.map((v) => PARK_BY_ID[v.parkId]).filter((p, i, a) => i === 0 || a[i - 1].id !== p.id);
  const bestCat = r.bestCat && s.categories.find((c) => c.id === r.bestCat![0]);
  const stats = [
    { label: 'Parks', value: String(r.parks.length) },
    { label: 'New stamps', value: String(r.newParks.length) },
    { label: 'Park days', value: String(r.days) },
    { label: 'States', value: String(r.states.size) },
    { label: 'Species', value: String(r.species.length) },
    { label: 'Avg rating', value: fmtScore(r.avgScore) },
  ];

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 14 }}>
        <button className="icon-btn" aria-label="Back" onClick={() => nav(-1)}><Icon.back size={18} /></button>
        <div className="grow"><div className="eyebrow">Year in review</div></div>
        {r.visits.length > 0 && <button className="icon-btn" aria-label="Share" onClick={() => setSharing(true)}><Icon.share size={18} /></button>}
      </div>
      {years.length > 1 && (
        <div className="chips" style={{ marginBottom: 10 }}>
          {years.map((y) => <button key={y} className={`chip ${y === year ? 'on' : ''}`} onClick={() => setYear(y)}>{y}</button>)}
        </div>
      )}
      <div className="yr-hero">{year}</div>
      {r.visits.length === 0 ? (
        <div className="empty"><div className="big">🏕️</div>No park visits logged in {year} yet.</div>
      ) : (
        <>
          <div className="stat-grid" style={{ marginTop: 14 }}>
            {stats.map((x) => <div key={x.label} className="stat"><b>{x.value}</b><span>{x.label}</span></div>)}
          </div>
          <div style={{ marginTop: 14 }}>
            <UsMap id="year-map" visited={new Set(r.parks)} route={route} showUnvisited={false} interactive={false} />
          </div>
          {r.top && (
            <Link to={`/park/${r.top.v.parkId}`} className="card row" style={{ marginTop: 12 }}>
              <div className="preview-img" style={{ width: 64, height: 64 }}><ParkThumb parkId={r.top.v.parkId} /></div>
              <div className="grow">
                <div className="eyebrow">Favorite park</div>
                <div className="display" style={{ fontSize: 20 }}>{PARK_BY_ID[r.top.v.parkId].name}</div>
                <StarRating value={r.top.s} size={14} />
              </div>
            </Link>
          )}
          <div className="list" style={{ marginTop: 12 }}>
            {bestCat && <div className="card small">Your best category this year was <b>{bestCat.icon} {bestCat.label}</b> ({fmtScore(r.bestCat![1])} avg).</div>}
            {r.topCompanion && <div className="card small">Most-traveled-with: <b>👤 {r.topCompanion}</b></div>}
            {r.species.length > 0 && <div className="card small"><b>Wildlife:</b> {r.species.join(', ')}</div>}
            {r.badges.length > 0 && (
              <div className="card">
                <div className="eyebrow" style={{ marginBottom: 8 }}>Badges earned</div>
                <div className="chips">{r.badges.map((b) => <span key={b.id} className="pill gold">{b.icon} {b.name}</span>)}</div>
              </div>
            )}
          </div>
          <div className="section">
            <h3>Timeline</h3>
            <div className="list">
              {r.visits.map((v) => (
                <Link key={v.id} to={`/park/${v.parkId}`} className="park-row">
                  <div className="thumb"><ParkThumb parkId={v.parkId} /></div>
                  <div className="grow"><div className="name">{PARK_BY_ID[v.parkId].name}</div><div className="small muted">{fmtDate(v.start, { month: 'long', day: 'numeric' })}</div></div>
                  {r.newParks.includes(v.parkId) && <span className="pill rust">New</span>}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
      {sharing && (
        <ShareModal name={`parks-${year}`} title={`My ${year} in national parks`} onClose={() => setSharing(false)}
          build={() => yearCard({ year, stats, topPark: r.top ? PARK_BY_ID[r.top.v.parkId].name : undefined, topScore: r.top?.s, mapSvg: document.getElementById('year-map') as unknown as SVGSVGElement, count: s.visitedIds.size })} />
      )}
    </div>
  );
}

export function GalleryPage() {
  const s = useStore();
  const nav = useNavigate();
  const [park, setPark] = useState('');
  const [open, setOpen] = useState<PhotoMeta | null>(null);
  const visitById = Object.fromEntries([...s.visits, ...s.forestVisits].map((v) => [v.id, v]));
  const photos = s.allPhotos.filter((p) => !park || p.parkId === park)
    .sort((a, b) => (visitById[b.visitId]?.start || '').localeCompare(visitById[a.visitId]?.start || '') || b.createdAt - a.createdAt);
  const parksWithPhotos = [...new Set(s.allPhotos.map((p) => p.parkId))];
  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 14 }}>
        <button className="icon-btn" aria-label="Back" onClick={() => nav(-1)}><Icon.back size={18} /></button>
        <h1 className="grow">Gallery</h1>
        <span className="pill">{s.allPhotos.length} photos</span>
      </div>
      {parksWithPhotos.length > 1 && (
        <div className="chips" style={{ marginBottom: 12 }}>
          <button className={`chip ${park === '' ? 'on' : ''}`} onClick={() => setPark('')}>All</button>
          {parksWithPhotos.map((id) => <button key={id} className={`chip ${park === id ? 'on' : ''}`} onClick={() => setPark(id)}>{placeById(id)?.name}</button>)}
        </div>
      )}
      {photos.length === 0 ? <div className="empty"><div className="big">📷</div>Add photos when you log a visit and they’ll show up here.</div> : (
        <div className="gallery">
          {photos.map((p) => (
            <figure key={p.id} onClick={() => setOpen(p)}>
              <img src={p.thumb} alt="" loading="lazy" />
              <figcaption>{placeById(p.parkId)?.name}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {open && <Lightbox photo={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function SettingsPage() {
  const s = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [addingCat, setAddingCat] = useState(false);
  const [cfgText, setCfgText] = useState('');
  const [migrating, setMigrating] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const pass = passStatus(s.settings.passExpiry);
  const fb = firebase();
  const cfgFromEnv = !!import.meta.env.VITE_FIREBASE_API_KEY;

  const exportJson = async () => {
    const withFull = (list: PhotoMeta[]) => Promise.all(list.map(async (p) => ({ ...p, full: await s.getPhoto(p.id) })));
    const [photos, forestPhotos] = await Promise.all([withFull(s.photos), withFull(s.forestPhotos)]);
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), visits: s.visits, photos, forestVisits: s.forestVisits, forestPhotos, settings: s.settings, wishlist: s.wishlist }, null, 1)], { type: 'application/json' });
    download(blob, `park-passport-backup-${new Date().toISOString().slice(0, 10)}.json`);
  };
  const exportCsv = () => {
    const cats = s.categories;
    const esc = (x: any) => `"${String(x ?? '').replace(/"/g, '""')}"`;
    const rows = [['Name', 'Type', 'State', 'Arrived', 'Left', 'Season', 'Overall', ...cats.map((c) => c.label), 'Would return', 'Companions', 'Weather', 'Wildlife', 'Review']];
    for (const v of [...s.visits, ...s.forestVisits].sort((a, b) => a.start.localeCompare(b.start))) {
      const vals = Object.values(v.ratings || {});
      const place = placeById(v.parkId)!;
      rows.push([place.name, place.kind === 'forest' ? 'National forest' : 'National park', place.states.join('/'), v.start, v.end, v.season,
        vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : '', ...cats.map((c) => String(v.ratings?.[c.id] ?? '')),
        v.wouldReturn, (v.companions || []).join('; '), (v.weather || []).join('; '), (v.wildlife || []).join('; '), v.review]);
    }
    download(new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' }), 'park-visits.csv');
  };
  const importJson = async (f?: File) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const visits = [...(data.visits || []), ...(data.forestVisits || [])];
      for (const v of visits) await s.saveVisit(v);
      for (const p of [...(data.photos || []), ...(data.forestPhotos || [])]) { const { full, ...meta } = p; if (full) await s.addPhoto(meta, full); }
      if (data.settings) await s.updateSettings(data.settings);
      if (data.wishlist) await s.setWishlist(data.wishlist);
      toast(`Imported ${visits.length} visits`);
    } catch {
      toast('That file isn’t a Park Passport backup');
    }
  };

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 14 }}>
        <button className="icon-btn" aria-label="Back" onClick={() => nav(-1)}><Icon.back size={18} /></button>
        <h1 className="grow">Settings</h1>
      </div>

      <div className="section" style={{ marginTop: 0 }}>
        <h3>Account & sync</h3>
        <div className="card stack">
          {s.user ? (
            <>
              <div>Signed in as <b>{s.user.email || s.user.displayName}</b></div>
              <div className="small muted">Your passport syncs through Firebase and works offline. Changes made without signal upload when you reconnect.</div>
              <div className="row">
                <button className="btn sm" disabled={migrating} onClick={async () => {
                  setMigrating(true);
                  const r = await migrateLocalToCloud(s.backend);
                  setMigrating(false);
                  toast(`Copied ${r.visits} visits and ${r.photos} photos from this device`);
                }}>{migrating ? 'Copying…' : 'Copy on-device data to account'}</button>
                <button className="btn sm ghost" onClick={() => signOut(fb!.auth)}>Sign out</button>
              </div>
            </>
          ) : fb ? (
            <>
              <div className="small">Using on-device storage. Sign in to sync across phones and keep a cloud backup.</div>
              <button className="btn sm primary" onClick={() => { localStorage.removeItem('pp-skip-auth'); location.reload(); }}>Sign in</button>
            </>
          ) : (
            <div className="small muted">Your passport is saved on this device. Add a Firebase config below to sync between phones and share the app with a couple of people.</div>
          )}
          {!cfgFromEnv && (
            <details>
              <summary className="small" style={{ cursor: 'pointer', color: 'var(--gold)' }}>{getFirebaseConfig() ? 'Change Firebase config' : 'Connect Firebase'}</summary>
              <p className="small muted">Firebase console → Project settings → Your apps → Web app → copy the <code>firebaseConfig</code> snippet and paste it here.</p>
              <textarea className="textarea" style={{ minHeight: 100, fontFamily: 'monospace', fontSize: 12 }} placeholder="{ apiKey: '…', authDomain: '…', projectId: '…', appId: '…' }" value={cfgText} onChange={(e) => setCfgText(e.target.value)} />
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn sm primary" disabled={!cfgText} onClick={() => { try { saveFirebaseConfig(cfgText); location.reload(); } catch (e: any) { toast(e.message || 'Invalid config'); } }}>Save & reload</button>
                {getFirebaseConfig() && <button className="btn sm danger" onClick={() => { saveFirebaseConfig(null); location.reload(); }}>Disconnect</button>}
              </div>
            </details>
          )}
        </div>
      </div>

      <div className="section">
        <h3>Profile</h3>
        <div className="field">
          <label>Display name (shown on share cards & headers)</label>
          <input className="input" defaultValue={s.settings.displayName} onBlur={(e) => s.updateSettings({ displayName: e.target.value.trim() })} placeholder="Your name" />
        </div>
      </div>

      <div className="section">
        <h3>Annual park pass</h3>
        <div className="card stack">
          <div className="field">
            <label>Valid through (passes expire at the end of the month you bought them)</label>
            <input type="month" className="input" value={s.settings.passExpiry || ''} onChange={(e) => s.updateSettings({ passExpiry: e.target.value || undefined })} />
          </div>
          {pass && (
            <div className={`small ${pass.expired ? '' : 'muted'}`} style={{ color: pass.expired ? 'var(--danger)' : pass.soon ? 'var(--rust)' : undefined }}>
              {pass.expired ? `Expired ${pass.end.toLocaleDateString()}` : `Valid for ${pass.daysLeft} more days (through ${pass.end.toLocaleDateString()})`}
            </div>
          )}
          {s.settings.passExpiry && (
            <button className="btn sm" onClick={() => download(passIcs(s.settings.passExpiry!), 'park-pass-reminder.ics')}>📅 Add renewal reminder to my calendar</button>
          )}
          <div className="tiny muted">You’ll also see a banner on the map 30 days before it expires.</div>
        </div>
      </div>

      <div className="section">
        <h3>Live park data</h3>
        <div className="card stack">
          <div className="small muted">Alerts, closures, fees, hours and campgrounds come from the National Park Service. Get a free key at nps.gov/subjects/developer (takes a minute).</div>
          <input className="input" defaultValue={s.settings.npsApiKey} placeholder={import.meta.env.VITE_NPS_API_KEY ? 'Using key from app config' : 'NPS API key'} onBlur={(e) => s.updateSettings({ npsApiKey: e.target.value.trim() || undefined })} />
        </div>
      </div>

      <div className="section">
        <h3>Review categories</h3>
        <div className="card">
          <div className="chips">
            {DEFAULT_CATEGORIES.map((c) => <span key={c.id} className="pill">{c.icon} {c.label}</span>)}
            {s.settings.customCategories.map((c) => (
              <button key={c.id} className="chip on" onClick={() => s.updateSettings({ customCategories: s.settings.customCategories.filter((x) => x.id !== c.id) })}>
                {c.icon} {c.label}<span className="x">✕</span>
              </button>
            ))}
          </div>
          <button className="btn sm" style={{ marginTop: 12 }} onClick={() => setAddingCat(true)}><Icon.plus size={14} /> Add custom category</button>
          {s.settings.customCategories.length > 0 && <div className="tiny muted" style={{ marginTop: 8 }}>Removing a custom category hides it; past ratings are kept in your data.</div>}
        </div>
      </div>

      {s.settings.customWildlife.length > 0 && (
        <div className="section">
          <h3>Custom wildlife</h3>
          <div className="chips">
            {s.settings.customWildlife.map((w) => <button key={w} className="chip on" onClick={() => s.updateSettings({ customWildlife: s.settings.customWildlife.filter((x) => x !== w) })}>🐾 {w}<span className="x">✕</span></button>)}
          </div>
        </div>
      )}

      <div className="section">
        <h3>Your data</h3>
        <div className="list">
          <button className="btn block" onClick={exportJson}>⬇︎ Full backup (with photos)</button>
          <button className="btn block" onClick={exportCsv}>⬇︎ Visits spreadsheet (CSV)</button>
          <button className="btn block ghost" onClick={() => importRef.current?.click()}>⬆︎ Restore from backup</button>
          <input ref={importRef} type="file" accept="application/json" hidden onChange={(e) => importJson(e.target.files?.[0])} />
        </div>
      </div>
      <div className="center tiny muted" style={{ marginTop: 30 }}>Park Passport · {s.backend.kind === 'cloud' ? 'Cloud sync on' : 'On-device mode'}</div>
      {addingCat && <AddCategory onClose={() => setAddingCat(false)} />}
    </div>
  );
}
