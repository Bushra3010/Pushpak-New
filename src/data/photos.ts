import { sb, servedUrl } from './supabase';
import type { Product } from './types';

/**
 * Item and category photos are files in Supabase Storage; the item itself only keeps their address.
 * They share the public bucket of the 360° photos (supabase/spin360.sql: anyone can view, only staff can change).
 * Older photos may still sit inside the item data as "data:" text, which makes every page load heavy: see api.movePhotos.
 */
const BUCKET = 'spin360';
export const isInline = (src?: string) => /^data:image\/(jpeg|webp);base64,/.test(src ?? '');
export const inlineCount = (p: Pick<Product, 'images'>) => p.images.filter((x) => isInline(x.src)).length;

function toBlob(src: string): Blob {
  const [head, body] = src.split(',');
  return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type: head.slice(5, head.indexOf(';')) });
}

/** Uploads one photo and returns its public address. The same path is simply written again, so a repeat is harmless. */
export async function storePhoto(path: string, src: string): Promise<string> {
  const blob = toBlob(src);
  const { error } = await sb.storage.from(BUCKET).upload(`photos/${path}`, blob, { contentType: blob.type, upsert: true, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return sb.storage.from(BUCKET).getPublicUrl(`photos/${path}`).data.publicUrl;
}

/** Address of every photo of this item that was still inside the data, by photo id. */
export async function storeItemPhotos(p: Pick<Product, 'id' | 'images'>): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  await Promise.all(p.images.filter((im) => isInline(im.src)).map(async (im) => { out[im.id] = await storePhoto(`${p.id}/${im.id}.jpg`, im.src); }));
  return out;
}

/** Can the stored photo really be opened? Asked before the copy inside the item data is dropped. */
export async function photoOpens(url: string): Promise<boolean> {
  try { const r = await fetch(servedUrl(url), { cache: 'no-store' }); return r.ok && (r.headers.get('content-type') ?? '').startsWith('image/') && (await r.blob()).size > 0; } catch { return false; }
}
