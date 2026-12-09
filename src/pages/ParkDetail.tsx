import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PARKS, PARK_BY_ID, STATE_NAMES } from '../data/parks';
import { WEATHER, WILDLIFE, WOULD_RETURN } from '../data/constants';
import { useStore, visitScore } from '../lib/store';
import { driveEstimate, miles } from '../lib/geo';
import StarRating, { fmtScore } from '../components/StarRating';
import Stamp from '../components/Stamp';
import ShareModal from '../components/ShareModal';
import Lightbox from '../components/Lightbox';
import { Icon, ParkThumb, fmtRange, useToast } from '../components/ui';
import { getAlerts, getCampgrounds, getParkInfo, getThingsToDo, npsKey, type NpsAlert, type NpsCampground, type NpsPark, type NpsThing } from '../lib/nps';
import { parkCard } from '../lib/share';
import type { PhotoMeta } from '../lib/types';

function fmtAcres(a: number) {
  if (a >= 1e6) return `${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${Math.round(a / 1e3)}K`;
  return String(a);
}

export default function ParkDetail() {
  const { id = '' } = useParams();
  const park = PARK_BY_ID[id];
  const s = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const [sharing, setSharing] = useState(false);
  const [lightbox, setLightbox] = useState<PhotoMeta | null>(null);
  const stampRef = useRef<HTMLDivElement>(null);
  if (!park) return <div className="page empty">Park not found.</div>;

  const visits = s.visitsByPark[id] || [];
  const score = s.parkScore(id);
  const year = String(new Date().getFullYear());
  const onWish = (s.wishlist.years[year] || []).includes(id);
  const photos = s.photos.filter((p) => p.parkId === id);

  const catScores = s.categories
    .map((c) => ({ cat: c, v: s.parkCategoryScore(id, c.id) }))
    .filter((x): x is { cat: typeof x.cat; v: number } => x.v != null);

  const nearby = PARKS.filter((p) => p.id !== id).map((p) => ({ p, d: miles(park, p) })).sort((a, b) => a.d - b.d).slice(0, 4);

  const toggleWish = () => {
    const list = s.wishlist.years[year] || [];
    s.setWishlist({ years: { ...s.wishlist.years, [year]: onWish ? list.filter((x) => x !== id) : [...list, id] } });
    toast(onWish ? `Removed from ${year} wishlist` : `Added to ${year} wishlist`);
  };

  const latest = visits[visits.length - 1];

  return (
    <div className="page">
      <div className="hero">
        <ParkThumb parkId={id} full />
        <div className="hero-top">
          <button className="icon-btn" aria-label="Back" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}><Icon.back size={18} /></button>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" aria-label="Wishlist" onClick={toggleWish}>{onWish ? <Icon.heartFill size={18} /> : <Icon.heart size={18} />}</button>
            <button className="icon-btn" aria-label="Share" onClick={() => setSharing(true)}><Icon.share size={18} /></button>
          </div>
        </div>
        <div className="hero-title">
          <div className="eyebrow" style={{ color: 'var(--gold)' }}>{park.states.map((x) => STATE_NAMES[x] || x).join(' · ')}</div>
          <h1 style={{ maxWidth: visits.length ? '70%' : '100%' }}>{park.name}</h1>
        </div>
        {visits.length > 0 && <div className="hero-stamp" ref={stampRef}><Stamp park={park} date={visits[0].start} size={104} /></div>}
      </div>

      <div className="row between" style={{ marginTop: 14 }}>
        {visits.length ? (
          <div>
            <div className="row" style={{ gap: 8 }}>
              <StarRating value={score} size={20} />
              <span className="display" style={{ fontSize: 22 }}>{fmtScore(score)}</span>
            </div>
            <div className="small muted">{visits.length} visit{visits.length > 1 ? 's' : ''} · first {fmtRange(visits[0].start)}</div>
          </div>
        ) : <div className="small muted">Not visited yet</div>}
        <Link to={`/park/${id}/visit/new`} className={`btn ${visits.length ? '' : 'primary'}`}>
          {visits.length ? <><Icon.plus size={16} /> Visit</> : '✓ Check it off'}
        </Link>
      </div>

      {catScores.length > 0 && (
        <div className="section">
          <h3>Your ratings</h3>
          <div className="card cat-bars">
            {catScores.map(({ cat, v }) => (
              <div key={cat.id} className="cat-bar">
                <span>{cat.icon} {cat.label}</span>
                <div className="bar"><div style={{ width: `${(v / 5) * 100}%` }} /></div>
                <b>{fmtScore(v)}</b>
              </div>
            ))}
          </div>
        </div>
      )}

      {visits.length > 0 && (
        <div className="section">
          <h3>Visits</h3>
          <div className="list">
            {[...visits].reverse().map((v) => {
              const sc = visitScore(v);
              const ret = WOULD_RETURN.find((w) => w.id === v.wouldReturn);
              const vp = photos.filter((p) => p.visitId === v.id);
              return (
                <div key={v.id} className="visit-card">
                  <div className="row between">
                    <div>
                      <div className="display" style={{ fontSize: 17 }}>{fmtRange(v.start, v.end)}</div>
                      <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
                        {v.season && <span className="pill">{v.season}</span>}
                        {ret && <span className="pill rust">{ret.icon} {ret.label}</span>}
                      </div>
                    </div>
                    <Link to={`/park/${id}/visit/${v.id}`} className="icon-btn" aria-label="Edit visit"><Icon.edit size={16} /></Link>
                  </div>
                  {sc != null && <div className="row" style={{ marginTop: 10, gap: 8 }}><StarRating value={sc} size={16} /><span className="small">{fmtScore(sc)}</span></div>}
                  {v.review && <p className="prose" style={{ margin: '10px 0 0' }}>{v.review}</p>}
                  {(v.weather?.length > 0 || v.wildlife?.length > 0 || v.companions?.length > 0) && (
                    <div className="chips" style={{ marginTop: 10 }}>
                      {v.weather?.map((w) => { const o = WEATHER.find((x) => x.id === w); return <span key={w} className="pill">{o?.icon} {o?.label || w}</span>; })}
                      {v.wildlife?.map((w) => { const o = WILDLIFE.find((x) => x.id === w); return <span key={w} className="pill">{o?.icon || '🐾'} {o?.label || w}</span>; })}
                      {v.companions?.map((c) => <span key={c} className="pill gold">👤 {c}</span>)}
                    </div>
                  )}
                  {vp.length > 0 && (
                    <div className="visit-photos">
                      {vp.map((p) => <img key={p.id} src={p.thumb} alt="" onClick={() => setLightbox(p)} />)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="section">
        <h3>About</h3>
        <p style={{ marginTop: 0 }}>{park.knownFor}</p>
        <div className="facts">
          <div className="fact"><b>{park.est}</b><span>Established</span></div>
          <div className="fact"><b>{fmtAcres(park.acres)}</b><span>Acres</span></div>
          <div className="fact"><b>{park.states.join('/')}</b><span>{park.states.length > 1 ? 'States' : 'State'}</span></div>
        </div>
        <div className="card" style={{ marginTop: 8 }}>
          <div className="eyebrow">Best time to visit</div>
          <div style={{ marginTop: 4 }}>{park.best}</div>
          <MonthStrip months={park.bestMonths} />
        </div>
        <div className="card" style={{ marginTop: 8 }}>
          <div className="eyebrow">Top hikes & must-dos</div>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            {park.hikes.map((h) => <li key={h} style={{ padding: '3px 0' }}>{h}</li>)}
          </ol>
        </div>
      </div>

      <LiveInfo code={park.nps} apiKey={npsKey(s.settings.npsApiKey)} />

      <div className="section">
        <div className="row between" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0, color: 'var(--cream-dim)' }}>Nearby parks</h3>
          <Link to={`/plan?tab=trip&from=${id}`} className="small" style={{ color: 'var(--gold)' }}>Plan a trip →</Link>
        </div>
        <div className="list">
          {nearby.map(({ p }) => (
            <Link key={p.id} to={`/park/${p.id}`} className="park-row">
              <div className="thumb"><ParkThumb parkId={p.id} />{s.visitedIds.has(p.id) && <span className="check">✓</span>}</div>
              <div className="grow"><div className="name">{p.name}</div><div className="small muted">≈ {driveEstimate(park, p).toLocaleString()} mi by road · {p.states.join('/')}</div></div>
            </Link>
          ))}
        </div>
      </div>

      {lightbox && <Lightbox photo={lightbox} onClose={() => setLightbox(null)} />}
      {sharing && (
        <ShareModal name={`${park.id}-card`} title={park.name} onClose={() => setSharing(false)}
          build={async () => {
            const cover = latest?.coverPhotoId || photos[0]?.id;
            const full = cover ? await s.getPhoto(cover) : undefined;
            return parkCard({
              park,
              photo: full,
              score,
              ratings: [...catScores].sort((a, b) => b.v - a.v),
              dates: visits.length ? (visits.length > 1 ? `${visits.length} visits · since ${visits[0].start.slice(0, 4)}` : fmtRange(visits[0].start, visits[0].end)) : 'On my list',
              review: latest?.review,
              count: s.visitedIds.size,
              stampSvg: stampRef.current?.querySelector('svg'),
            });
          }} />
      )}
    </div>
  );
}

function MonthStrip({ months }: { months: number[] }) {
  const L = 'JFMAMJJASOND';
  const now = new Date().getMonth() + 1;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12,1fr)', gap: 3, marginTop: 10 }}>
      {[...L].map((l, i) => {
        const on = months.includes(i + 1);
        return (
          <div key={i} style={{ textAlign: 'center' }}>
            <div style={{ height: 6, borderRadius: 3, background: on ? 'var(--sage)' : 'var(--ink-3)' }} />
            <div className="tiny" style={{ marginTop: 3, color: i + 1 === now ? 'var(--gold)' : 'var(--muted)', fontWeight: i + 1 === now ? 700 : 400 }}>{l}</div>
          </div>
        );
      })}
    </div>
  );
}

function LiveInfo({ code, apiKey }: { code: string; apiKey: string }) {
  const [info, setInfo] = useState<NpsPark | null>(null);
  const [alerts, setAlerts] = useState<NpsAlert[]>([]);
  const [camps, setCamps] = useState<NpsCampground[]>([]);
  const [things, setThings] = useState<NpsThing[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const [stale, setStale] = useState<number | null>(null);

  useEffect(() => {
    if (!apiKey) return;
    setState('loading');
    Promise.allSettled([getParkInfo(code, apiKey), getAlerts(code, apiKey), getCampgrounds(code, apiKey), getThingsToDo(code, apiKey)]).then(([p, a, c, t]) => {
      if (p.status === 'rejected') return setState('error');
      setInfo(p.value.data[0] || null);
      if (p.value.stale) setStale(p.value.cachedAt);
      if (a.status === 'fulfilled') setAlerts(a.value.data);
      if (c.status === 'fulfilled') setCamps(c.value.data);
      if (t.status === 'fulfilled') setThings(t.value.data);
      setState('ok');
    });
  }, [code, apiKey]);

  return (
    <div className="section">
      <div className="row between" style={{ marginBottom: 10 }}>
        <h3 style={{ margin: 0, color: 'var(--cream-dim)' }}>Live from the Park Service</h3>
        {stale && <span className="pill">Offline · saved {new Date(stale).toLocaleDateString()}</span>}
      </div>
      {!apiKey && (
        <div className="card small">
          Add a free National Park Service API key in <Link to="/you/settings" style={{ color: 'var(--gold)' }}>Settings</Link> to see live alerts, closures, fees, hours and campgrounds here.
        </div>
      )}
      {state === 'loading' && <div className="card small muted">Checking conditions…</div>}
      {state === 'error' && <div className="card small muted">Couldn’t reach the Park Service. You may be offline; live info will load next time you’re connected.</div>}
      {state === 'ok' && info && (
        <div className="list">
          {alerts.length > 0 ? alerts.slice(0, 6).map((a) => (
            <div key={a.id} className={`alert ${a.category === 'Park Closure' || a.category === 'Danger' ? 'danger' : ''}`}>
              <div className="small" style={{ fontWeight: 600 }}>{a.category === 'Park Closure' ? '⛔' : a.category === 'Danger' ? '⚠️' : 'ℹ️'} {a.title}</div>
              <div className="small muted" style={{ marginTop: 2 }}>{a.description.slice(0, 220)}{a.description.length > 220 ? '…' : ''}</div>
            </div>
          )) : <div className="alert" style={{ borderColor: 'var(--sage)', background: 'rgba(143,174,139,.08)' }}><span className="small">✓ No current alerts</span></div>}

          {info.entranceFees?.length > 0 && (
            <details className="card">
              <summary>Entrance fees</summary>
              {info.entranceFees.map((f, i) => <div key={i} className="row between small" style={{ marginTop: 8 }}><span>{f.title}</span><b>${Number(f.cost).toFixed(0)}</b></div>)}
            </details>
          )}
          {info.operatingHours?.length > 0 && (
            <details className="card">
              <summary>Hours & seasons</summary>
              {info.operatingHours.slice(0, 4).map((h, i) => <div key={i} className="small" style={{ marginTop: 8 }}><b>{h.name}</b><div className="muted">{h.description}</div></div>)}
            </details>
          )}
          {info.weatherInfo && (
            <details className="card">
              <summary>Weather</summary>
              <p className="small muted" style={{ marginBottom: 0 }}>{info.weatherInfo}</p>
            </details>
          )}
          {camps.length > 0 && (
            <details className="card">
              <summary>Campgrounds ({camps.length})</summary>
              {camps.map((c) => (
                <div key={c.id} className="small" style={{ marginTop: 10 }}>
                  <div className="row between"><b>{c.name}</b>{c.reservationUrl && <a href={c.reservationUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--gold)' }}>Reserve ↗</a>}</div>
                  <div className="muted">{Number(c.numberOfSitesReservable) || 0} reservable · {Number(c.numberOfSitesFirstComeFirstServe) || 0} first-come</div>
                </div>
              ))}
            </details>
          )}
          {things.length > 0 && (
            <details className="card">
              <summary>Things to do ({things.length})</summary>
              {things.slice(0, 12).map((t) => (
                <a key={t.id} href={t.url} target="_blank" rel="noreferrer" className="small" style={{ display: 'block', marginTop: 10 }}>
                  <b>{t.title}</b>{t.duration && <span className="muted"> · {t.duration}</span>}
                  <div className="muted">{t.shortDescription}</div>
                </a>
              ))}
            </details>
          )}
          <a href={info.url} target="_blank" rel="noreferrer" className="btn ghost block small">Official NPS page ↗</a>
        </div>
      )}
    </div>
  );
}
