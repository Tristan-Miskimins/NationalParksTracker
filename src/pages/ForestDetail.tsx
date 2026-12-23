import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ShareModal from '../components/ShareModal';
import Stamp from '../components/Stamp';
import StarRating, { fmtScore } from '../components/StarRating';
import VisitHistory, { useCategoryScores } from '../components/VisitHistory';
import { Icon, ParkThumb, fmtAcres, fmtRange } from '../components/ui';
import { FORESTS, FOREST_BY_ID } from '../data/forests';
import { PARKS, STATE_NAMES, type Place } from '../data/parks';
import { placePath } from '../data/places';
import { miles } from '../lib/geo';
import { parkCard } from '../lib/share';
import { useStore } from '../lib/store';

const nearest = <T extends Place>(from: Place, list: T[], n: number) =>
  list.filter((p) => p.id !== from.id).map((p) => ({ p, d: miles(from, p) })).sort((a, b) => a.d - b.d).slice(0, n);

export default function ForestDetail() {
  const { id = '' } = useParams();
  const forest = FOREST_BY_ID[id];
  const s = useStore();
  const nav = useNavigate();
  const [sharing, setSharing] = useState(false);
  const stampRef = useRef<HTMLDivElement>(null);
  const catScores = useCategoryScores(id);
  if (!forest) return <div className="page empty">Forest not found.</div>;

  const visits = s.visitsByPark[id] || [];
  const latest = visits[visits.length - 1];
  const score = s.parkScore(id);
  const fullName = `${forest.name} National Forest`;
  const query = encodeURIComponent(fullName);

  const nearby = (title: string, list: Place[]) => (
    <div className="section">
      <h3>{title}</h3>
      <div className="list">
        {nearest(forest, list, 3).map(({ p, d }) => (
          <Link key={p.id} to={placePath(p.id)} className="park-row">
            <div className="thumb"><ParkThumb parkId={p.id} />{s.visitsByPark[p.id] && <span className="check">✓</span>}</div>
            <div className="grow"><div className="name">{p.name}</div><div className="small muted">≈ {Math.round(d).toLocaleString()} mi away · {p.states.join('/')}</div></div>
          </Link>
        ))}
      </div>
    </div>
  );

  return (
    <div className="page">
      <div className="hero">
        <ParkThumb parkId={id} full />
        <div className="hero-top">
          <button className="icon-btn" aria-label="Back" onClick={() => (history.length > 1 ? nav(-1) : nav('/forests'))}><Icon.back size={18} /></button>
          <button className="icon-btn" aria-label="Share" onClick={() => setSharing(true)}><Icon.share size={18} /></button>
        </div>
        <div className="hero-title">
          <div className="eyebrow" style={{ color: 'var(--gold)' }}>National forest · {forest.states.map((x) => STATE_NAMES[x]).join(' · ')}</div>
          <h1 style={{ maxWidth: visits.length ? '70%' : '100%' }}>{forest.name}</h1>
        </div>
        {visits.length > 0 && <div className="hero-stamp" ref={stampRef}><Stamp park={forest} date={visits[0].start} size={104} /></div>}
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
        <Link to={`/forest/${id}/visit/new`} className={`btn ${visits.length ? '' : 'primary'}`}>
          {visits.length ? <><Icon.plus size={16} /> Visit</> : '✓ Check it off'}
        </Link>
      </div>

      <VisitHistory placeId={id} />

      <div className="section">
        <h3>About</h3>
        <p style={{ marginTop: 0 }}>{forest.knownFor}</p>
        <div className="facts">
          <div className="fact"><b>{forest.est}</b><span>Established</span></div>
          <div className="fact"><b>{fmtAcres(forest.acres)}</b><span>Acres</span></div>
          <div className="fact"><b>{forest.states.join('/')}</b><span>{forest.states.length > 1 ? 'States' : forest.states[0] === 'PR' ? 'Territory' : 'State'}</span></div>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <a className="btn sm grow" href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noreferrer">Open in Maps ↗</a>
          <a className="btn sm grow" href={`https://www.recreation.gov/search?q=${query}`} target="_blank" rel="noreferrer">Find camping ↗</a>
        </div>
      </div>

      {nearby('Nearby forests', FORESTS)}
      {nearby('Nearby national parks', PARKS)}

      {sharing && (
        <ShareModal name={`${id}-card`} title={fullName} onClose={() => setSharing(false)}
          build={async () => {
            const cover = latest?.coverPhotoId || s.forestPhotos.find((p) => p.parkId === id)?.id;
            return parkCard({
              park: forest,
              photo: cover ? await s.getPhoto(cover) : undefined,
              score,
              ratings: [...catScores].sort((a, b) => b.v - a.v),
              dates: visits.length ? (visits.length > 1 ? `${visits.length} visits · since ${visits[0].start.slice(0, 4)}` : fmtRange(visits[0].start, visits[0].end)) : 'On my list',
              review: latest?.review,
              count: s.visitedForestIds.size,
              total: FORESTS.length,
              stampSvg: stampRef.current?.querySelector('svg'),
            });
          }} />
      )}
    </div>
  );
}
