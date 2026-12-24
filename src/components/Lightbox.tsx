import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import type { PhotoMeta } from '../lib/types';
import { placeById } from '../data/places';
import { shareCanvas } from '../lib/share';
import { loadImage } from '../lib/images';

export default function Lightbox({ photo, onClose }: { photo: PhotoMeta; onClose: () => void }) {
  const { getPhoto } = useStore();
  const [src, setSrc] = useState(photo.thumb);
  useEffect(() => { getPhoto(photo.id).then((d) => d && setSrc(d)); }, [photo.id]);
  const share = async () => {
    const img = await loadImage(src);
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    c.getContext('2d')!.drawImage(img, 0, 0);
    await shareCanvas(c, `${photo.parkId}-photo`, placeById(photo.parkId)?.name || 'Photo');
  };
  return (
    <div className="lightbox" onClick={onClose}>
      <img src={src} alt="" onClick={(e) => e.stopPropagation()} />
      <div className="row" style={{ marginTop: 14 }}>
        <span className="display" style={{ fontSize: 16 }}>{placeById(photo.parkId)?.name}</span>
        <button className="btn sm" onClick={(e) => { e.stopPropagation(); share(); }}>Share</button>
        <button className="btn sm ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
