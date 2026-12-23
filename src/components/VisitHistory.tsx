import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WEATHER, WILDLIFE, WOULD_RETURN, type Category } from '../data/constants';
import { placePath } from '../data/places';
import { useStore, visitScore } from '../lib/store';
import type { PhotoMeta } from '../lib/types';
import Lightbox from './Lightbox';
import StarRating, { fmtScore } from './StarRating';
import { Icon, fmtRange } from './ui';

/** Average score per category, for the categories that have been rated. */
export function useCategoryScores(id: string) {
  const s = useStore();
  return s.categories
    .map((c) => ({ cat: c, v: s.parkCategoryScore(id, c.id) }))
    .filter((x): x is { cat: Category; v: number } => x.v != null);
}

/** Your ratings and visit log for one park or forest. */
export default function VisitHistory({ placeId: id }: { placeId: string }) {
  const s = useStore();
  const [lightbox, setLightbox] = useState<PhotoMeta | null>(null);
  const catScores = useCategoryScores(id);
  const visits = s.visitsByPark[id] || [];
  const photos = s.allPhotos.filter((p) => p.parkId === id);

  return (
    <>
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
                    <Link to={`${placePath(id)}/visit/${v.id}`} className="icon-btn" aria-label="Edit visit"><Icon.edit size={16} /></Link>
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

      {lightbox && <Lightbox photo={lightbox} onClose={() => setLightbox(null)} />}
    </>
  );
}
