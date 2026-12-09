import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PARKS, PARK_BY_ID, type Park } from '../data/parks';
import { useStore } from '../lib/store';
import { driveEstimate, miles, orderRoute } from '../lib/geo';
import UsMap from '../components/UsMap';
import { Icon, Modal, ParkThumb, useToast } from '../components/ui';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISLANDS = new Set(['npsa', 'viis', 'drto', 'chis', 'isro', 'hale', 'havo']);
const FLY_IN = new Set(['gaar', 'kova', 'lacl', 'katm', 'glba']);

const PRESETS: { name: string; ids: string[] }[] = [
  { name: 'Utah Mighty 5', ids: ['zion', 'brca', 'care', 'arch', 'cany'] },
  { name: 'Grand Circle', ids: ['grca', 'zion', 'brca', 'care', 'arch', 'meve'] },
  { name: 'Yellowstone & Tetons', ids: ['yell', 'grte', 'glac'] },
  { name: 'Pacific Northwest', ids: ['olym', 'mora', 'noca', 'crla'] },
  { name: 'California Classics', ids: ['yose', 'seki', 'kica', 'pinn', 'deva', 'jotr'] },
  { name: 'Colorado Loop', ids: ['romo', 'grsa', 'blca', 'meve'] },
  { name: 'Southwest Desert', ids: ['sagu', 'whsa', 'cave', 'gumo', 'bibe'] },
  { name: 'Black Hills & Badlands', ids: ['badl', 'wica', 'thro'] },
  { name: 'Appalachian Run', ids: ['shen', 'neri', 'grsm', 'cong'] },
  { name: 'South Florida', ids: ['ever', 'bisc', 'drto'] },
  { name: 'Alaska Road Trip', ids: ['dena', 'kefj', 'wrst'] },
];

export default function PlanPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'trip' ? 'trip' : 'wish';
  return (
    <div className="page">
      <div className="page-head"><h1>Plan</h1></div>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button className={tab === 'wish' ? 'on' : ''} onClick={() => setParams({})}>Wishlist</button>
        <button className={tab === 'trip' ? 'on' : ''} onClick={() => setParams({ tab: 'trip' })}>Trip planner</button>
      </div>
      {tab === 'wish' ? <WishlistTab /> : <TripTab from={params.get('from') || ''} />}
    </div>
  );
}

function ParkPicker({ exclude, onPick, onClose, title }: { exclude: Set<string>; onPick: (id: string) => void; onClose: () => void; title: string }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const [onlyNew, setOnlyNew] = useState(true);
  const list = PARKS.filter((p) => !exclude.has(p.id) && (!onlyNew || !s.visitedIds.has(p.id)) && p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal onClose={onClose}>
      <h2 style={{ marginBottom: 10 }}>{title}</h2>
      <div className="search"><Icon.search size={16} /><input className="input" autoFocus placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <label className="row small muted" style={{ margin: '10px 0' }}><input type="checkbox" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} /> Only parks I haven’t visited</label>
      <div className="list picker">
        {list.map((p) => (
          <button key={p.id} className="park-row" style={{ textAlign: 'left' }} onClick={() => onPick(p.id)}>
            <div className="thumb"><ParkThumb parkId={p.id} />{s.visitedIds.has(p.id) && <span className="check">✓</span>}</div>
            <div className="grow"><div className="name">{p.name}</div><div className="small muted">{p.states.join(' · ')} · best {p.best.split('(')[0].trim()}</div></div>
            <Icon.plus size={18} />
          </button>
        ))}
      </div>
    </Modal>
  );
}

function WishlistTab() {
  const s = useStore();
  const toast = useToast();
  const now = new Date().getFullYear();
  const years = [...new Set([String(now), String(now + 1), ...Object.keys(s.wishlist.years)])].sort();
  const [year, setYear] = useState(String(now));
  const [picking, setPicking] = useState(false);
  const list = s.wishlist.years[year] || [];
  const save = (l: string[]) => s.setWishlist({ years: { ...s.wishlist.years, [year]: l } });
  const doneIn = (id: string) => (s.visitsByPark[id] || []).some((v) => v.start.startsWith(year));
  const done = list.filter(doneIn).length;
  const move = (i: number, d: number) => { const l = [...list]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); save(l); };

  return (
    <>
      <div className="chips" style={{ marginBottom: 14 }}>
        {years.map((y) => <button key={y} className={`chip ${year === y ? 'on' : ''}`} onClick={() => setYear(y)}>{y}</button>)}
        <button className="chip" onClick={() => setYear(String(Number(years[years.length - 1]) + 1))}>+ Year</button>
      </div>
      {list.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="row between"><span className="display" style={{ fontSize: 18 }}>{year} goals</span><span className="pill gold">{done} / {list.length} done</span></div>
          <div className="progress" style={{ marginTop: 10 }}><div style={{ width: `${(done / list.length) * 100}%` }} /></div>
        </div>
      )}
      <div className="list">
        {list.map((id, i) => {
          const p = PARK_BY_ID[id];
          const d = doneIn(id);
          return (
            <div key={id} className={`wish-row ${d ? 'done' : ''}`}>
              <span className="num">{d ? '✓' : i + 1}</span>
              <Link to={`/park/${id}`} className="grow">
                <div className="name display" style={{ fontSize: 16 }}>{p.name}</div>
                <div className="tiny muted">Best: {p.bestMonths.map((m) => MONTHS[m - 1]).join(' ')}</div>
              </Link>
              <div className="mini-btns">
                <button disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">▲</button>
                <button disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="Move down">▼</button>
                <button onClick={() => save(list.filter((x) => x !== id))} aria-label="Remove">✕</button>
              </div>
            </div>
          );
        })}
      </div>
      {list.length === 0 && <div className="empty"><div className="big">🗺️</div>Which parks are you dreaming about for {year}?</div>}
      <button className="btn primary block" style={{ marginTop: 14 }} onClick={() => setPicking(true)}><Icon.plus size={16} /> Add a park to {year}</button>
      {list.length > 1 && <Link to={`/plan?tab=trip&ids=${list.join(',')}`} className="btn block" style={{ marginTop: 8 }}>Turn into a trip →</Link>}
      {picking && <ParkPicker title={`Add to ${year}`} exclude={new Set(list)} onClose={() => setPicking(false)} onPick={(id) => { save([...list, id]); toast(`${PARK_BY_ID[id].name} added`); }} />}
    </>
  );
}

function TripTab({ from }: { from: string }) {
  const s = useStore();
  const [params] = useSearchParams();
  const initial = params.get('ids')?.split(',').filter((x) => PARK_BY_ID[x]) || (from ? [from] : []);
  const [ids, setIds] = useState<string[]>(initial);
  const [picking, setPicking] = useState(false);
  const [radius, setRadius] = useState(500);

  const ordered = useMemo(() => orderRoute(ids.map((i) => PARK_BY_ID[i])), [ids]);
  const legs = ordered.slice(1).map((p, i) => ({ a: ordered[i], b: p, mi: driveEstimate(ordered[i], p) }));
  const total = legs.reduce((a, l) => a + l.mi, 0);
  const bestOverlap = useMemo(() => {
    if (!ordered.length) return [];
    return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => ordered.every((p) => p.bestMonths.includes(m)));
  }, [ordered]);
  const hasFlight = ordered.some((p) => ISLANDS.has(p.id) || FLY_IN.has(p.id)) || new Set(ordered.map((p) => p.states[0] === 'AK' ? 'AK' : 'L48')).size > 1;

  const suggestions = useMemo(() => {
    if (!ordered.length) return [];
    const inTrip = new Set(ids);
    return PARKS.filter((p) => !inTrip.has(p.id))
      .map((p) => ({ p, d: Math.min(...ordered.map((o) => miles(o, p))) }))
      .filter((x) => x.d <= radius)
      .sort((a, b) => +s.visitedIds.has(a.p.id) - +s.visitedIds.has(b.p.id) || a.d - b.d)
      .slice(0, 8);
  }, [ids, radius, s.visitedIds]);

  return (
    <>
      {ids.length === 0 ? (
        <>
          <p className="muted" style={{ marginTop: 0 }}>Pick a starting park and I’ll suggest others nearby, ordered into a sensible route.</p>
          <button className="btn primary block" onClick={() => setPicking(true)}><Icon.plus size={16} /> Choose a starting park</button>
          <div className="section">
            <h3>Classic combos</h3>
            <div className="list">
              {PRESETS.map((pr) => {
                const left = pr.ids.filter((i) => !s.visitedIds.has(i)).length;
                return (
                  <button key={pr.name} className="park-row" style={{ textAlign: 'left' }} onClick={() => setIds(pr.ids)}>
                    <div className="thumb"><ParkThumb parkId={pr.ids[0]} /></div>
                    <div className="grow">
                      <div className="name">{pr.name}</div>
                      <div className="small muted">{pr.ids.length} parks · {left === 0 ? 'all visited ✓' : `${left} new for you`}</div>
                    </div>
                    <span className="muted">›</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <>
          <UsMap visited={s.visitedIds} route={ordered} highlight={new Set([...ids, ...suggestions.map((x) => x.p.id)])} interactive />
          <div className="stat-grid" style={{ marginTop: 12 }}>
            <div className="stat"><b>{ordered.length}</b><span>Parks</span></div>
            <div className="stat"><b>{total ? (total >= 1000 ? `${(total / 1000).toFixed(1)}k` : total) : '–'}</b><span>≈ Road miles</span></div>
            <div className="stat"><b>{ordered.filter((p) => !s.visitedIds.has(p.id)).length}</b><span>New stamps</span></div>
          </div>
          <div className="card small" style={{ marginTop: 8 }}>
            <b>Best months for all of these: </b>
            {bestOverlap.length ? bestOverlap.map((m) => MONTHS[m - 1]).join(', ') : <span className="muted">no single month is ideal for every park, so consider splitting the trip.</span>}
            {hasFlight && <div className="muted" style={{ marginTop: 6 }}>✈️ Some legs need a flight or boat; mileage is straight-line × 1.3.</div>}
          </div>

          <div className="section">
            <h3>Route</h3>
            <div className="list">
              {ordered.map((p, i) => (
                <div key={p.id}>
                  {i > 0 && <div className="tiny muted" style={{ padding: '2px 0 6px 44px' }}>↓ ≈ {legs[i - 1].mi.toLocaleString()} mi · ~{Math.max(1, Math.round(legs[i - 1].mi / 55))} h drive</div>}
                  <div className="wish-row">
                    <span className="num">{i + 1}</span>
                    <Link to={`/park/${p.id}`} className="grow">
                      <div className="display" style={{ fontSize: 16 }}>{p.name} {s.visitedIds.has(p.id) && <span className="pill gold">✓</span>}</div>
                      <div className="tiny muted">{p.hikes[0]} · {p.hikes[1]}</div>
                    </Link>
                    <div className="mini-btns"><button onClick={() => setIds(ids.filter((x) => x !== p.id))} aria-label="Remove">✕</button></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="section">
            <div className="row between" style={{ marginBottom: 10 }}>
              <h3 style={{ margin: 0, color: 'var(--cream-dim)' }}>Add nearby</h3>
              <select className="select" style={{ width: 'auto', padding: '6px 10px' }} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                <option value={250}>within 250 mi</option>
                <option value={500}>within 500 mi</option>
                <option value={800}>within 800 mi</option>
              </select>
            </div>
            <div className="list">
              {suggestions.map(({ p, d }) => <Suggestion key={p.id} p={p} d={d} visited={s.visitedIds.has(p.id)} onAdd={() => setIds([...ids, p.id])} />)}
              {suggestions.length === 0 && <div className="small muted">Nothing else within {radius} miles. Try a wider radius.</div>}
            </div>
          </div>
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn grow" onClick={() => setPicking(true)}><Icon.plus size={16} /> Add any park</button>
            <button className="btn ghost grow" onClick={() => setIds([])}>Start over</button>
          </div>
          <AddTripToWishlist ids={ordered.map((p) => p.id)} />
        </>
      )}
      {picking && <ParkPicker title="Add to trip" exclude={new Set(ids)} onClose={() => setPicking(false)} onPick={(id) => { setIds([...ids, id]); setPicking(false); }} />}
    </>
  );
}

function Suggestion({ p, d, visited, onAdd }: { p: Park; d: number; visited: boolean; onAdd: () => void }) {
  return (
    <div className="park-row">
      <div className="thumb"><ParkThumb parkId={p.id} />{visited && <span className="check">✓</span>}</div>
      <Link to={`/park/${p.id}`} className="grow">
        <div className="name">{p.name}</div>
        <div className="small muted">{Math.round(d)} mi away{visited ? ' · visited' : ''}</div>
      </Link>
      <button className="btn sm" onClick={onAdd}><Icon.plus size={14} /> Add</button>
    </div>
  );
}

function AddTripToWishlist({ ids }: { ids: string[] }) {
  const s = useStore();
  const toast = useToast();
  const now = new Date().getFullYear();
  const [year, setYear] = useState(String(now));
  return (
    <div className="card row" style={{ marginTop: 12 }}>
      <span className="small grow">Save these parks to your wishlist for</span>
      <select className="select" style={{ width: 'auto', padding: '6px 10px' }} value={year} onChange={(e) => setYear(e.target.value)}>
        {[now, now + 1, now + 2].map((y) => <option key={y}>{y}</option>)}
      </select>
      <button className="btn sm primary" onClick={() => {
        const cur = s.wishlist.years[year] || [];
        s.setWishlist({ years: { ...s.wishlist.years, [year]: [...cur, ...ids.filter((i) => !cur.includes(i))] } });
        toast(`Saved to ${year} wishlist`);
      }}>Save</button>
    </div>
  );
}
