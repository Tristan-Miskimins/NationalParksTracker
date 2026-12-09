import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import UsMap from '../components/UsMap';
import StarRating, { fmtScore } from '../components/StarRating';
import ShareModal from '../components/ShareModal';
import { Icon, ParkThumb, fmtRange } from '../components/ui';
import { useStore } from '../lib/store';
import { PARK_BY_ID } from '../data/parks';
import { passStatus } from '../lib/ics';
import { progressCard } from '../lib/share';
import { yearsWithVisits } from '../lib/stats';

type Mode = 'stars' | 'route' | 'wish';

export default function MapPage() {
  const s = useStore();
  const nav = useNavigate();
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('stars');
  const [routeYear, setRouteYear] = useState('all');
  const [sharing, setSharing] = useState(false);
  const count = s.visitedIds.size;
  const thisYear = String(new Date().getFullYear());
  const wish = new Set(s.wishlist.years[thisYear] || []);
  const years = yearsWithVisits(s.visits);

  const route = useMemo(() => {
    if (mode !== 'route') return undefined;
    return [...s.visits]
      .filter((v) => routeYear === 'all' || v.start.startsWith(routeYear))
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((v) => PARK_BY_ID[v.parkId])
      .filter((p, i, arr) => p && (i === 0 || arr[i - 1].id !== p.id));
  }, [mode, routeYear, s.visits]);

  const pass = passStatus(s.settings.passExpiry);
  const p = sel ? PARK_BY_ID[sel] : null;
  const pv = sel ? s.visitsByPark[sel] : undefined;
  const recent = [...s.visits].sort((a, b) => b.start.localeCompare(a.start)).slice(0, 8);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Park Passport</div>
          <div className="progress-head" style={{ marginTop: 6 }}>
            <span className="big">{count}</span><span className="of">/ 63 parks</span>
          </div>
        </div>
        <button className="icon-btn" aria-label="Share progress" onClick={() => setSharing(true)}><Icon.share size={18} /></button>
      </div>
      <div className="progress"><div style={{ width: `${(count / 63) * 100}%` }} /></div>
      <div className="row between small muted" style={{ marginTop: 6 }}>
        <span>{Math.round((count / 63) * 100)}% complete</span>
        <span>{63 - count} to go</span>
      </div>

      {pass && (pass.soon || pass.expired) && (
        <Link to="/you/settings" className="banner" style={{ marginTop: 14 }}>
          <span>🎫</span>
          <span className="grow">{pass.expired ? 'Your annual park pass has expired.' : `Your annual park pass expires in ${pass.daysLeft} day${pass.daysLeft === 1 ? '' : 's'}.`}</span>
          <span className="muted">›</span>
        </Link>
      )}

      <div className="seg" style={{ margin: '16px 0 10px' }}>
        <button className={mode === 'stars' ? 'on' : ''} onClick={() => setMode('stars')}>★ Stars</button>
        <button className={mode === 'route' ? 'on' : ''} onClick={() => setMode('route')}>My route</button>
        <button className={mode === 'wish' ? 'on' : ''} onClick={() => setMode('wish')}>{thisYear} wishlist</button>
      </div>

      {mode === 'route' && years.length > 0 && (
        <div className="chips" style={{ marginBottom: 10 }}>
          <button className={`chip ${routeYear === 'all' ? 'on' : ''}`} onClick={() => setRouteYear('all')}>All time</button>
          {years.map((y) => <button key={y} className={`chip ${routeYear === y ? 'on' : ''}`} onClick={() => setRouteYear(y)}>{y}</button>)}
        </div>
      )}

      <UsMap id="main-map" visited={s.visitedIds} selectedId={sel} onSelect={setSel} route={route}
        wish={mode === 'wish' ? wish : undefined}
        highlight={mode === 'wish' ? wish : mode === 'route' ? new Set(route?.map((p) => p.id)) : undefined} />

      <div className="map-legend">
        <span><svg width="14" height="14" viewBox="-10 -10 20 20"><path d="M0,-9L2.1,-2.9L8.6,-2.8L3.4,1.1L5.3,7.3L0,3.6L-5.3,7.3L-3.4,1.1L-8.6,-2.8L-2.1,-2.9Z" fill="var(--gold)" /></svg>Visited</span>
        <span><svg width="14" height="14" viewBox="-10 -10 20 20"><path d="M0,-9L2.1,-2.9L8.6,-2.8L3.4,1.1L5.3,7.3L0,3.6L-5.3,7.3L-3.4,1.1L-8.6,-2.8L-2.1,-2.9Z" fill="none" stroke="var(--cream-dim)" strokeWidth="1.4" /></svg>Not yet</span>
        {mode === 'wish' && <span><svg width="14" height="14" viewBox="-10 -10 20 20"><path d="M0,-9L2.1,-2.9L8.6,-2.8L3.4,1.1L5.3,7.3L0,3.6L-5.3,7.3L-3.4,1.1L-8.6,-2.8L-2.1,-2.9Z" fill="none" stroke="var(--rust)" strokeWidth="2" /></svg>On wishlist</span>}
        <span className="grow" style={{ textAlign: 'right' }}>Pinch or double-tap to zoom</span>
      </div>

      {mode === 'route' && route && route.length < 2 && (
        <div className="muted small center" style={{ marginTop: 12 }}>Log at least two visits to draw your route.</div>
      )}
      {mode === 'wish' && wish.size === 0 && (
        <div className="muted small center" style={{ marginTop: 12 }}>No parks on your {thisYear} wishlist yet. <Link to="/plan" style={{ color: 'var(--gold)' }}>Add some →</Link></div>
      )}

      {recent.length > 0 && (
        <div className="section">
          <h3>Recent visits</h3>
          <div className="list">
            {recent.slice(0, 4).map((v) => (
              <Link key={v.id} to={`/park/${v.parkId}`} className="park-row">
                <div className="thumb"><ParkThumb parkId={v.parkId} /></div>
                <div className="grow">
                  <div className="name">{PARK_BY_ID[v.parkId].name}</div>
                  <div className="small muted">{fmtRange(v.start, v.end)}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
      {s.visits.length === 0 && (
        <div className="card center" style={{ marginTop: 20 }}>
          <div style={{ fontSize: 32 }}>🏕️</div>
          <h2 style={{ margin: '6px 0' }}>Start your passport</h2>
          <p className="muted small">Tap any star on the map, or browse the list, to log your first park.</p>
          <Link to="/parks" className="btn primary">Browse all 63 parks</Link>
        </div>
      )}

      {p && (
        <div className="sheet">
          <div className="preview">
            <div className="preview-img"><ParkThumb parkId={p.id} /></div>
            <div className="grow">
              <div className="eyebrow">{p.states.join(' · ')} · est. {p.est}</div>
              <h2 style={{ fontSize: 22, margin: '3px 0 4px' }}>{p.name}</h2>
              {pv ? (
                <div className="row" style={{ gap: 6 }}>
                  <StarRating value={s.parkScore(p.id)} size={15} />
                  <span className="small">{fmtScore(s.parkScore(p.id))}</span>
                  <span className="small muted">· {pv.length} visit{pv.length > 1 ? 's' : ''}</span>
                </div>
              ) : (
                <div className="small muted">Not visited yet · best {p.best.split('(')[0].trim()}</div>
              )}
            </div>
            <button className="icon-btn" aria-label="Close" onClick={() => setSel(null)} style={{ alignSelf: 'flex-start' }}><Icon.x size={16} /></button>
          </div>
          <div className="row" style={{ padding: '0 12px 12px' }}>
            <button className="btn grow" onClick={() => nav(`/park/${p.id}`)}>View park</button>
            <button className="btn primary grow" onClick={() => nav(`/park/${p.id}/visit/new`)}>{pv ? 'Log another visit' : '✓ Check it off'}</button>
          </div>
        </div>
      )}

      {sharing && (
        <ShareModal name="my-parks" title="My national parks" onClose={() => setSharing(false)}
          build={() => progressCard(document.getElementById('main-map') as unknown as SVGSVGElement, count,
            count ? `${Math.round((count / 63) * 100)}% of America's national parks` : 'The journey begins')} />
      )}
    </div>
  );
}
