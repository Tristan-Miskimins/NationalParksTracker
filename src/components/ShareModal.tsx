import { useEffect, useState } from 'react';
import { Modal, useToast } from './ui';
import { shareCanvas } from '../lib/share';

/** Renders a share card, previews it, and sends it to the phone's share sheet as a PNG. */
export default function ShareModal({ build, name, title, onClose }: { build: () => Promise<HTMLCanvasElement>; name: string; title: string; onClose: () => void }) {
  const [c, setC] = useState<HTMLCanvasElement | null>(null);
  const [err, setErr] = useState('');
  const toast = useToast();
  useEffect(() => { build().then(setC).catch((e) => setErr(String(e?.message || e))); }, []);
  return (
    <Modal onClose={onClose}>
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2>Share card</h2>
        <button className="btn sm ghost" onClick={onClose}>Close</button>
      </div>
      {err && <div className="alert danger">{err}</div>}
      {!c && !err && <div className="empty">Printing your card…</div>}
      {c && <img className="share-preview" src={c.toDataURL('image/png')} alt="Share card preview" />}
      <button className="btn primary block" style={{ marginTop: 14 }} disabled={!c}
        onClick={async () => {
          const r = await shareCanvas(c!, name, title);
          if (r === 'downloaded') toast('Saved image');
          if (r !== 'cancelled') onClose();
        }}>Share image</button>
    </Modal>
  );
}
