import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PARKS, REGION_COLORS, type Region } from '../data/parks';
import { useStore } from '../lib/store';
import StarRating, { fmtScore } from '../components/StarRating';
import { Icon, ParkThumb, fmtDate } from '../components/ui';

type Filter = 'all' | 'visited' | 'todo';
type Sort = 'az' | 'rating' | 'recent' | 'est' | 'size';

export default function ParksPage() {
  const s = useStore();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'rank' ? 'rank' : 'browse';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('az');
  const [region, setRegion] = useState<Region | ''>('');
  const [rankBy, setRankBy] = useState('overall');

  const list = useMemo(() => {
    let l = PARKS.filter((p) => {
      if (q && !(`${p.name} ${p.states.join(' ')} ${p.knownFor}`.toLowerCase().includes(q.toLowerCase()))) return false;
      if (filter === 'visited' && !s.visitedIds.has(p.id)) return false;
      if (filter === 'todo' && s.visitedIds.has(p.id)) return false;
      if (region && p.region !== region) return false;
      return true;
    });
    const last = (id: string) => s.visitsByPark[id]?.slice(-1)[0]?.start || '';
    if (sort === 'rating') l = [...l].sort((a, b) => (s.parkScore(b.id) ?? -1) - (s.parkScore(a.id) ?? -1));
    if (sort === 'recent') l = [...l].sort((a, b) => last(b.id).localeCompare(last(a.id)));
    if (sort === 'est') l = [...l].sort((a, b) => a.est - b.est);
    if (sort === 'size') l = [...l].sort((a, b) => b.acres - a.acres);
    return l;
  }, [q, filter, sort, region, s.visitsByPark]);

  const ranked = useMemo(() => {
    const score = (id: string) => (rankBy === 'overall' ? s.parkScore(id) : s.parkCategoryScore(id, rankBy));
    return PARKS.filter((p) => s.visitedIds.has(p.id))
      .map((p) => ({ p, v: score(p.id) }))
      .filter((x) => x.v != null)
      .sort((a, b) => b.v! - a.v!);
  }, [rankBy, s.visitsByPark]);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Parks</h1>
        <span className="pill gold">{s.visitedIds.size} / 63</span>
      </div>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button className={tab === 'browse' ? 'on' : ''} onClick={() => setParams({})}>Browse</button>
        <button className={tab === 'rank' ? 'on' : ''} onClick={() => setParams({ tab: 'rank' })}>Rankings</button>
      </div>

      {tab === 'browse' ? (
        <>
          <div className="search"><Icon.search size={16} /><input className="input" placeholder="Search parks, states…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <div className="seg grow">
              {(['all', 'visited', 'todo'] as Filter[]).map((f) => (
                <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'visited' ? 'Visited' : 'Not yet'}</button>
              ))}
            </div>
            <select className="select" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="az">A–Z</option>
              <option value="rating">Top rated</option>
              <option value="recent">Recent</option>
              <option value="est">Oldest</option>
              <option value="size">Largest</option>
            </select>
          </div>
          <div className="chips" style={{ marginTop: 10 }}>
            <button className={`chip ${region === '' ? 'on' : ''}`} onClick={() => setRegion('')}>All regions</button>
            {(Object.keys(REGION_COLORS) as Region[]).map((r) => (
              <button key={r} className={`chip ${region === r ? 'on' : ''}`} onClick={() => setRegion(r)}>{REGION_COLORS[r].label}</button>
            ))}
          </div>
          <div className="list" style={{ marginTop: 14 }}>
            {list.map((p) => {
              const vs = s.visitsByPark[p.id];
              return (
                <Link key={p.id} to={`/park/${p.id}`} className="park-row">
                  <div className="thumb"><ParkThumb parkId={p.id} />{vs && <span className="check">✓</span>}</div>
                  <div className="grow">
                    <div className="name">{p.name}</div>
                    <div className="small muted">{p.states.join(' · ')} · {vs ? `Visited ${fmtDate(vs[vs.length - 1].start, { month: 'short', year: 'numeric' })}` : `Best ${p.best.split('(')[0].trim()}`}</div>
                  </div>
                  {vs && <div className="center"><StarRating value={s.parkScore(p.id)} size={12} /><div className="small">{fmtScore(s.parkScore(p.id))}</div></div>}
                </Link>
              );
            })}
            {list.length === 0 && <div className="empty">No parks match.</div>}
          </div>
        </>
      ) : (
        <>
          <div className="chips">
            <button className={`chip ${rankBy === 'overall' ? 'on' : ''}`} onClick={() => setRankBy('overall')}>⭐ Overall</button>
            {s.categories.map((c) => (
              <button key={c.id} className={`chip ${rankBy === c.id ? 'on' : ''}`} onClick={() => setRankBy(c.id)}>{c.icon} {c.label}</button>
            ))}
          </div>
          <div className="list" style={{ marginTop: 14 }}>
            {ranked.map(({ p, v }, i) => (
              <Link key={p.id} to={`/park/${p.id}`} className="park-row">
                <div className="rank">{i + 1}</div>
                <div className="thumb"><ParkThumb parkId={p.id} /></div>
                <div className="grow">
                  <div className="name">{p.name}</div>
                  <StarRating value={v} size={13} />
                </div>
                <div className="display" style={{ fontSize: 22, color: 'var(--gold)' }}>{fmtScore(v)}</div>
              </Link>
            ))}
            {ranked.length === 0 && <div className="empty"><div className="big">🏅</div>Rate some parks{rankBy !== 'overall' ? ' in this category' : ''} to see your rankings.</div>}
          </div>
        </>
      )}
    </div>
  );
}
