import { sb, servedUrl } from './supabase';
import { uid } from './store';
import type { LeadFile } from './types';

/** Photos and documents attached to leads. Private bucket: only signed-in staff can open the files (see supabase/lead_desk.sql). */
const BUCKET = 'lead-files';
export const LEAD_FILE_MAX_MB = 10;
export const LEAD_FILE_ACCEPT = 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt';
export const isImage = (f: Pick<LeadFile, 'type'>) => f.type.startsWith('image/');

/** Phone photos are several MB each: shrink them before upload. Anything that is not a photo goes up as it is. */
async function shrink(file: File, max = 1600): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const out = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.82));
    return out && out.size < file.size ? out : file;
  } catch { return file; }
}

export async function uploadLeadFile(leadId: string, file: File, by: string): Promise<LeadFile> {
  const body = await shrink(file);
  if (body.size > LEAD_FILE_MAX_MB * 1024 * 1024) throw new Error(`${file.name} is larger than ${LEAD_FILE_MAX_MB} MB.`);
  const type = body === file ? (file.type || 'application/octet-stream') : 'image/jpeg';
  const id = uid('lf');
  const ext = body === file ? (file.name.match(/\.[a-z0-9]{1,6}$/i)?.[0] ?? '') : '.jpg';
  const path = `${leadId}/${id}${ext.toLowerCase()}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, body, { contentType: type });
  if (error) {
    throw new Error(/bucket not found/i.test(error.message)
      ? 'File storage for leads is not switched on yet. Run supabase/lead_desk.sql in Supabase once, then try again.'
      : `Could not upload ${file.name}: ${error.message}`);
  }
  return { id, name: file.name, path, type, size: body.size, at: new Date().toISOString(), by };
}

/** Short-lived links (1 hour) for showing or opening the files. */
export async function leadFileUrls(files: LeadFile[]): Promise<Record<string, string>> {
  if (!files.length) return {};
  const { data } = await sb.storage.from(BUCKET).createSignedUrls(files.map((f) => f.path), 3600);
  const out: Record<string, string> = {};
  (data ?? []).forEach((d, i) => { if (d.signedUrl) out[files[i].id] = servedUrl(d.signedUrl); });
  return out;
}

/** Delete files from storage (best effort). */
export async function removeLeadFiles(files: LeadFile[]) {
  if (files.length) await sb.storage.from(BUCKET).remove(files.map((f) => f.path));
}

export const fileSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
