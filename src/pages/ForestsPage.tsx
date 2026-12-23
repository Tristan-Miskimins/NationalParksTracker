import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import UsMap from '../components/UsMap';
import StarRating, { fmtScore } from '../components/StarRating';
import ShareModal from '../components/ShareModal';
import { Icon, ParkThumb, fmtAcres, fmtDate } from '../components/ui';
import { FORESTS, FOREST_BY_ID } from '../data/forests';
import { STATE_NAMES } from '../data/parks';
import { progressCard } from '../lib/share';
import { useStore } from '../lib/store';

type Filter = 'all' | 'visited' | 'todo';
type Sort = 'az' | 'rating' | 'recent' | 'est' | 'size';

const TOTAL = FORESTS.length;
const STATES = [...new Set(FORESTS.flatMap((f) => f.states))].sort((a, b) => STATE_NAMES[a].localeCompare(STATE_NAMES[b]));

export default function ForestsPage() {
  const s = useStore();
  const nav = useNavigate();
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('az');
  const [state, setState] = useState('');
  const [sharing, setSharing] = useState(false);
  const visited = s.visitedForestIds;
  const count = visited.size;
  const pct = Math.round((count / TOTAL) * 100);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let l = FORESTS.filter((f) => {
      if (needle && !`${f.name} ${f.states.map((x) => `${x} ${STATE_NAMES[x]}`).join(' ')} ${f.knownFor}`.toLowerCase().includes(needle)) return false;
      if (filter === 'visited' && !visited.has(f.id)) return false;
      if (filter === 'todo' && visited.has(f.id)) return false;
      return !state || f.states.includes(state);
    });
    const last = (id: string) => s.visitsByPark[id]?.slice(-1)[0]?.start || '';
    if (sort === 'rating') l = l.sort((a, b) => (s.parkScore(b.id) ?? -1) - (s.parkScore(a.id) ?? -1));
    if (sort === 'recent') l = l.sort((a, b) => last(b.id).localeCompare(last(a.id)));
    if (sort === 'est') l = l.sort((a, b) => a.est - b.est);
    if (sort === 'size') l = l.sort((a, b) => b.acres - a.acres);
    return l;
  }, [q, filter, sort, state, s.visitsByPark]);

  const f = sel ? FOREST_BY_ID[sel] : null;
  const fv = sel ? s.visitsByPark[sel] : undefined;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">National forests</div>
          <div className="progress-head" style={{ marginTop: 6 }}>
            <span className="big">{count}</span><span className="of">/ {TOTAL} forests</span>
          </div>
        </div>
        <button className="icon-btn" aria-label="Share progress" onClick={() => setSharing(true)}><Icon.share size={18} /></button>
      </div>
      <div className="progress"><div style={{ width: `${(count / TOTAL) * 100}%` }} /></div>
      <div className="row between small muted" style={{ margin: '6px 0 14px' }}>
        <span>{pct}% complete</span>
        <span>{TOTAL - count} to go</span>
      </div>

      <UsMap id="forest-map" places={FORESTS} visited={visited} selectedId={sel} onSelect={setSel}
        highlight={state ? new Set(FORESTS.filter((x) => x.states.includes(state)).map((x) => x.id)) : undefined} />
      <div className="map-legend"><span>Tap a star for details · pinch or double-tap to zoom</span></div>

      <div className="search" style={{ marginTop: 16 }}><Icon.search size={16} /><input className="input" placeholder="Search forests, states…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="seg" style={{ marginTop: 10 }}>
        {(['all', 'visited', 'todo'] as Filter[]).map((x) => (
          <button key={x} className={filter === x ? 'on' : ''} onClick={() => setFilter(x)}>{x === 'all' ? 'All' : x === 'visited' ? 'Visited' : 'Not yet'}</button>
        ))}
      </div>
      <div className="row" style={{ marginTop: 10, gap: 8 }}>
        <select className="select grow" aria-label="State" value={state} onChange={(e) => setState(e.target.value)}>
          <option value="">All states</option>
          {STATES.map((x) => <option key={x} value={x}>{STATE_NAMES[x]}</option>)}
        </select>
        <select className="select grow" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="az">A–Z</option>
          <option value="rating">Top rated</option>
          <option value="recent">Recent</option>
          <option value="est">Oldest</option>
          <option value="size">Largest</option>
        </select>
      </div>

      <div className="list" style={{ marginTop: 14 }}>
        {list.map((x) => {
          const vs = s.visitsByPark[x.id];
          return (
            <Link key={x.id} to={`/forest/${x.id}`} className="park-row">
              <div className="thumb"><ParkThumb parkId={x.id} />{vs && <span className="check">✓</span>}</div>
              <div className="grow">
                <div className="name">{x.name}</div>
                <div className="small muted">{x.states.join(' · ')} · {vs ? `Visited ${fmtDate(vs[vs.length - 1].start, { month: 'short', year: 'numeric' })}` : `${fmtAcres(x.acres)} acres`}</div>
              </div>
              {vs && <div className="center"><StarRating value={s.parkScore(x.id)} size={12} /><div className="small">{fmtScore(s.parkScore(x.id))}</div></div>}
            </Link>
          );
        })}
        {list.length === 0 && <div className="empty">No forests match.</div>}
      </div>
      <p className="tiny muted center" style={{ marginTop: 16 }}>Forests that are officially paired, like Apache–Sitgreaves, count once. These {TOTAL} cover all 154 official names.</p>

      {f && (
        <div className="sheet">
          <div className="preview">
            <div className="preview-img"><ParkThumb parkId={f.id} /></div>
            <div className="grow">
              <div className="eyebrow">{f.states.join(' · ')} · est. {f.est}</div>
              <h2 style={{ fontSize: 22, margin: '3px 0 4px' }}>{f.name}</h2>
              {fv ? (
                <div className="row" style={{ gap: 6 }}>
                  <StarRating value={s.parkScore(f.id)} size={15} />
                  <span className="small">{fmtScore(s.parkScore(f.id))}</span>
                  <span className="small muted">· {fv.length} visit{fv.length > 1 ? 's' : ''}</span>
                </div>
              ) : <div className="small muted">Not visited yet · {fmtAcres(f.acres)} acres</div>}
            </div>
            <button className="icon-btn" aria-label="Close" onClick={() => setSel(null)} style={{ alignSelf: 'flex-start' }}><Icon.x size={16} /></button>
          </div>
          <div className="row" style={{ padding: '0 12px 12px' }}>
            <button className="btn grow" onClick={() => nav(`/forest/${f.id}`)}>View forest</button>
            <button className="btn primary grow" onClick={() => nav(`/forest/${f.id}/visit/new`)}>{fv ? 'Log another visit' : '✓ Check it off'}</button>
          </div>
        </div>
      )}

      {sharing && (
        <ShareModal name="my-forests" title="My national forests" onClose={() => setSharing(false)}
          build={() => progressCard(document.getElementById('forest-map') as unknown as SVGSVGElement, count,
            count ? `${pct}% of America's national forests` : 'The journey begins', TOTAL, 'FORESTS')} />
      )}
    </div>
  );
}
