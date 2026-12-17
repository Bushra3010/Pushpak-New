import { useRef, useState } from 'react';
import { Video, Images, Trash2, RotateCw } from 'lucide-react';
import type { Category, Product, Spin360 as SpinData } from '../data/types';
import { framesFromVideo, framesFromPhotos, uploadSpin, removeSpinFiles } from '../data/spin';
import { Spin360 } from '../components/Spin360';
import { useToast } from '../components/ui';

/** Item form section: make the 360° view from a short video or a set of photos. */
export function Spin360Editor({ p, category, canEdit, onChange }: {
  p: Product; category?: Category; canEdit: boolean; onChange: (spin: SpinData | null) => Promise<void>;
}) {
  const toast = useToast();
  const videoRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<{ label: string; pct: number } | null>(null);
  const has = !!p.spin360?.frames.length;

  const make = async (kind: 'video' | 'photos', files: File[]) => {
    if (!files.length) return;
    try {
      setBusy({ label: kind === 'video' ? 'Taking frames from the video…' : 'Preparing photos…', pct: 0 });
      const prog = (label: string, from: number, span: number) => (d: number, t: number) => setBusy({ label, pct: from + (d / t) * span });
      const blobs = kind === 'video'
        ? await framesFromVideo(files[0], prog('Taking frames from the video…', 0, 45))
        : await framesFromPhotos(files, prog('Preparing photos…', 0, 45));
      const spin = await uploadSpin(p.id, blobs, kind, prog('Uploading…', 45, 55));
      const old = p.spin360;
      await onChange(spin);
      removeSpinFiles(old).catch(() => undefined);
      toast(`360° view ready · ${spin.frames.length} angles`);
    } catch (e) {
      toast((e as Error).message, 'warn');
    }
    setBusy(null);
  };

  const remove = async () => {
    if (!confirm('Remove the 360° view of this item?')) return;
    const old = p.spin360;
    await onChange(null);
    removeSpinFiles(old).catch(() => undefined);
    toast('360° view removed');
  };

  return (
    <section className="card">
      <div className="card-head"><h3>4 · 360° view</h3><span className="tiny muted">{has ? `${p.spin360!.frames.length} angles · customers drag to turn the part` : 'Customers see a turnable schematic until you add one'}</span></div>
      <div className="spin-admin">
        <Spin360 p={p} category={category} />
        {busy ? (
          <div><small className="muted">{busy.label} {Math.round(busy.pct)}%</small><div className="spin-progress"><i style={{ width: `${busy.pct}%` }} /></div></div>
        ) : canEdit && (
          <div className="row gap wrap">
            <button className="btn primary" onClick={() => videoRef.current?.click()}><Video size={15} />{has ? 'Replace from video' : 'Make from a video'}</button>
            <button className="btn" onClick={() => photoRef.current?.click()}><Images size={15} />{has ? 'Replace from photos' : 'Upload photos in order'}</button>
            {has && <button className="btn ghost" onClick={remove}><Trash2 size={15} />Remove</button>}
          </div>
        )}
        <input ref={videoRef} type="file" accept="video/*" hidden onChange={(e) => { make('video', Array.from(e.target.files ?? [])); e.target.value = ''; }} />
        <input ref={photoRef} type="file" accept="image/*" multiple hidden onChange={(e) => { make('photos', Array.from(e.target.files ?? [])); e.target.value = ''; }} />
        <ul className="spin-tips">
          <li><RotateCw size={12} style={{ verticalAlign: -1 }} /> <b>Video (easiest):</b> put the part on a plain table, keep the phone still and turn the part slowly one full circle in 8–15 seconds.</li>
          <li><b>Photos:</b> 24–36 photos while turning the part a little each time. They are used in file-name order.</li>
        </ul>
      </div>
    </section>
  );
}
