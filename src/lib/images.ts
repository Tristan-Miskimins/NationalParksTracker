/** Resize + JPEG-compress an image file. Keeps photos small enough to live in Firestore (<1 MB/doc) and sync offline. */
export async function compressImage(file: File | Blob, maxDim: number, maxBytes: number): Promise<string> {
  const bmp = await createImageBitmap(file).catch(async () => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    URL.revokeObjectURL(url);
    return img;
  });
  const w0 = (bmp as any).width, h0 = (bmp as any).height;
  const scale = Math.min(1, maxDim / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * scale);
  c.height = Math.round(h0 * scale);
  c.getContext('2d')!.drawImage(bmp as any, 0, 0, c.width, c.height);
  let q = 0.85;
  let out = c.toDataURL('image/jpeg', q);
  // data URL length * 0.75 ≈ bytes
  while (out.length * 0.75 > maxBytes && q > 0.4) {
    q -= 0.1;
    out = c.toDataURL('image/jpeg', q);
  }
  return out;
}

export const makeFull = (f: File) => compressImage(f, 1600, 650_000);
export const makeThumb = (f: File) => compressImage(f, 420, 45_000);

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}
