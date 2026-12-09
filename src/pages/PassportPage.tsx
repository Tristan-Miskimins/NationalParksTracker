import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PARKS } from '../data/parks';
import { useStore } from '../lib/store';
import { badgeStatus, type BadgeStatus } from '../lib/stats';
import Stamp from '../components/Stamp';
import { Modal, fmtDate } from '../components/ui';

export default function PassportPage() {
  const s = useStore();
  const [tab, setTab] = useState<'stamps' | 'badges'>('stamps');
  const [order, setOrder] = useState<'az' | 'date'>('az');
  const [openBadge, setOpenBadge] = useState<BadgeStatus | null>(null);
  const badges = useMemo(() => badgeStatus(s.visits), [s.visits]);
  const earned = badges.filter((b) => b.earned).length;

  const parks = useMemo(() => {
    if (order === 'az') return PARKS;
    const first = (id: string) => s.firstVisit(id)?.start || '9999';
    return [...PARKS].sort((a, b) => first(a.id).localeCompare(first(b.id)) || a.name.localeCompare(b.name));
  }, [order, s.visitsByPark]);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Passport</h1>
        <span className="pill gold">{tab === 'stamps' ? `${s.visitedIds.size} / 63 stamps` : `${earned} / ${badges.length} badges`}</span>
      </div>
      <div className="seg" style={{ marginBottom: 14 }}>
        <button className={tab === 'stamps' ? 'on' : ''} onClick={() => setTab('stamps')}>Stamps</button>
        <button className={tab === 'badges' ? 'on' : ''} onClick={() => setTab('badges')}>Badges</button>
      </div>

      {tab === 'stamps' ? (
        <>
          <div className="row between" style={{ marginBottom: 10 }}>
            <span className="small muted">Your collection</span>
            <div className="seg" style={{ width: 180 }}>
              <button className={order === 'az' ? 'on' : ''} onClick={() => setOrder('az')}>A–Z</button>
              <button className={order === 'date' ? 'on' : ''} onClick={() => setOrder('date')}>By date</button>
            </div>
          </div>
          <div className="passport-book">
            <div className="stamp-grid">
              {parks.map((p) => {
                const fv = s.firstVisit(p.id);
                return (
                  <Link key={p.id} to={`/park/${p.id}`} className="stamp-cell">
                    <Stamp park={p} date={fv?.start} size={100} />
                    <div className="lbl">{fv ? p.name : <span style={{ opacity: 0.6 }}>{p.name}</span>}</div>
                  </Link>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="progress" style={{ marginBottom: 14 }}><div style={{ width: `${(earned / badges.length) * 100}%` }} /></div>
          <div className="badge-grid">
            {[...badges].sort((a, b) => +b.earned - +a.earned).map((b) => (
              <button key={b.def.id} className={`badge ${b.earned ? 'earned' : ''}`} onClick={() => setOpenBadge(b)}>
                <div className="ico">{b.def.icon}</div>
                <div className="nm">{b.def.name}</div>
                {b.earned ? <div className="tiny muted" style={{ marginTop: 4 }}>{fmtDate(b.earnedOn, { month: 'short', year: 'numeric' })}</div>
                  : <div className="pr"><div style={{ width: `${(b.progress[0] / b.progress[1]) * 100}%` }} /></div>}
              </button>
            ))}
          </div>
        </>
      )}

      {openBadge && (
        <Modal onClose={() => setOpenBadge(null)}>
          <div className="center">
            <div style={{ fontSize: 64, filter: openBadge.earned ? 'none' : 'grayscale(1) opacity(.5)' }}>{openBadge.def.icon}</div>
            <h2 style={{ marginTop: 6 }}>{openBadge.def.name}</h2>
            <p className="muted">{openBadge.def.desc}</p>
            {openBadge.earned
              ? <div className="pill gold">Earned {fmtDate(openBadge.earnedOn)}</div>
              : <>
                  <div className="progress" style={{ margin: '8px 0' }}><div style={{ width: `${(openBadge.progress[0] / openBadge.progress[1]) * 100}%` }} /></div>
                  <div className="small muted">{openBadge.progress[0]} of {openBadge.progress[1]}</div>
                </>}
          </div>
        </Modal>
      )}
    </div>
  );
}
