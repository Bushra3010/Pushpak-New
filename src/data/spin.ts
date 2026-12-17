import { sb } from './supabase';
import type { Spin360 } from './types';

const BUCKET = 'spin360';
export const SPIN_FRAMES = 36; // one photo every 10°

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the photo'))), 'image/jpeg', 0.8));

function canvasFor(w: number, h: number, max: number) {
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  return c;
}

/** A short video of the part turning one full circle → evenly spaced still frames. */
export async function framesFromVideo(file: File, onProgress: (done: number, total: number) => void, n = SPIN_FRAMES, max = 900): Promise<Blob[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await new Promise<void>((res, rej) => {
      v.onloadeddata = () => res();
      v.onerror = () => rej(new Error('This video cannot be read here. Record it as MP4 (or try Safari), or upload photos instead.'));
    });
    const d = v.duration;
    if (!isFinite(d) || d < 1) throw new Error('The video is too short. Record one slow full turn of 5–20 seconds.');
    const c = canvasFor(v.videoWidth, v.videoHeight, max);
    const ctx = c.getContext('2d')!;
    const out: Blob[] = [];
    for (let i = 0; i < n; i++) {
      v.currentTime = Math.min(d - 0.05, 0.02 + (i / n) * d);
      await new Promise<void>((res) => { v.onseeked = () => res(); });
      ctx.drawImage(v, 0, 0, c.width, c.height);
      out.push(await toBlob(c));
      onProgress(i + 1, n);
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Photos taken around the part (sorted by file name = shooting order) → resized frames. */
export async function framesFromPhotos(files: File[], onProgress: (done: number, total: number) => void, max = 900): Promise<Blob[]> {
  const list = files.filter((f) => f.type.startsWith('image/')).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).slice(0, 72);
  if (list.length < 8) throw new Error('Choose at least 8 photos taken all the way around the part (24–36 is best).');
  const out: Blob[] = [];
  for (const f of list) {
    const bmp = await createImageBitmap(f);
    const c = canvasFor(bmp.width, bmp.height, max);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    out.push(await toBlob(c));
    onProgress(out.length, list.length);
  }
  return out;
}

/** Upload the frames for one product; returns the new 360° record. */
export async function uploadSpin(productId: string, blobs: Blob[], source: Spin360['source'], onProgress: (done: number, total: number) => void): Promise<Spin360> {
  const folder = `${productId}/${Date.now()}`;
  const frames: string[] = new Array(blobs.length);
  let done = 0;
  const one = async (i: number) => {
    const path = `${folder}/${String(i).padStart(2, '0')}.jpg`;
    const { error } = await sb.storage.from(BUCKET).upload(path, blobs[i], { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    frames[i] = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    onProgress(++done, blobs.length);
  };
  for (let i = 0; i < blobs.length; i += 4) await Promise.all(blobs.slice(i, i + 4).map((_, k) => one(i + k)));
  return { frames, source, createdAt: new Date().toISOString() };
}

/** Delete an old set of frames (best effort). */
export async function removeSpinFiles(spin?: Spin360 | null) {
  const paths = (spin?.frames ?? []).map((u) => u.split(`/${BUCKET}/`)[1]).filter(Boolean);
  if (paths.length) await sb.storage.from(BUCKET).remove(paths);
}
