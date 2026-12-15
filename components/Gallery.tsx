'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { saveMedia, deleteMedia } from '@/app/(app)/actions';
import { uploadFile, resizeImage } from '@/lib/upload';
import { Modal, Field, ConfirmButton } from './ui';

type Album = { id: string; name: string };
type Item = { id: string; album_id: string | null; type: string; file_path: string; caption: string | null; taken_on: string | null; url: string };

export default function Gallery({ albums, items, canUpload, isManager }: { albums: Album[]; items: Item[]; canUpload: boolean; isManager: boolean }) {
  const [album, setAlbum] = useState<string>('');
  const [type, setType] = useState<'all' | 'image' | 'video'>('all');
  const [idx, setIdx] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [interval, setIntervalSec] = useState(6);
  const box = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const shown = useMemo(
    () => items.filter((i) => (!album || i.album_id === album) && (type === 'all' || i.type === type)),
    [items, album, type],
  );
  const cur = idx != null ? shown[idx] : null;
  const go = useCallback((d: number) => setIdx((i) => (i == null ? i : (i + d + shown.length) % shown.length)), [shown.length]);

  useEffect(() => {
    if (idx == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(1);
      if (e.key === 'ArrowRight') go(-1);
      if (e.key === 'Escape') { setIdx(null); setPlaying(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, go]);

  useEffect(() => {
    if (!playing || idx == null || cur?.type === 'video') return;
    const t = setTimeout(() => go(1), interval * 1000);
    return () => clearTimeout(t);
  }, [playing, idx, interval, go, cur]);

  const chip = (on: boolean) => clsx('seg-item', on && 'seg-item-on');

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <div className="seg overflow-x-auto">
          <button className={chip(!album)} onClick={() => setAlbum('')}>הכול</button>
          {albums.map((a) => <button key={a.id} className={chip(album === a.id)} onClick={() => setAlbum(a.id)}>{a.name}</button>)}
        </div>
        <div className="seg">
          {(['all', 'image', 'video'] as const).map((t) => (
            <button key={t} className={chip(type === t)} onClick={() => setType(t)}>{{ all: 'תמונות וסרטונים', image: 'תמונות', video: 'סרטונים' }[t]}</button>
          ))}
        </div>
        <span className="flex-1" />
        {shown.length > 0 && <button className="btn-secondary" onClick={() => { setIdx(0); setPlaying(true); }}>מצגת</button>}
        {canUpload && (
          <Modal title="העלאה לגלריה" trigger={<button className="btn-primary">העלאה</button>}>
            <UploadForm albums={albums} />
          </Modal>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="panel px-5 py-10 text-center text-ink-400">אין עדיין תמונות באלבום הזה.</div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((i, n) => (
            <button key={i.id} onClick={() => setIdx(n)} className="group relative aspect-square overflow-hidden rounded bg-mist-100">
              {i.type === 'video' ? (
                <>
                  <video src={i.url} muted preload="metadata" className="h-full w-full object-cover" />
                  <span className="absolute bottom-2 left-2 bg-ink-900/70 px-1.5 py-0.5 text-[11px] font-bold text-white">וידאו</span>
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.url} alt={i.caption ?? ''} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
              )}
              {i.caption && <span className="absolute inset-x-0 bottom-0 bg-ink-900/70 px-2 py-1.5 text-right text-[13px] text-white">{i.caption}</span>}
            </button>
          ))}
        </div>
      )}

      {cur && (
        <div
          ref={box}
          className="fixed inset-0 z-50 flex flex-col bg-ink-900 text-white"
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current == null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            if (Math.abs(dx) > 50) go(dx > 0 ? 1 : -1);
            touchX.current = null;
          }}
        >
          <div className="flex items-center gap-2 p-3">
            <button onClick={() => { setIdx(null); setPlaying(false); }} className="px-2 py-1 text-[15px] hover:text-mist-300">סגירה</button>
            <span className="num text-base opacity-70" dir="ltr">{idx! + 1} / {shown.length}</span>
            <span className="flex-1" />
            <select value={interval} onChange={(e) => setIntervalSec(+e.target.value)} className="bg-transparent px-2 py-1 text-sm">
              {[4, 6, 8, 12].map((s) => <option key={s} value={s} className="text-black">{s} שניות</option>)}
            </select>
            <button onClick={() => setPlaying((p) => !p)} className="px-2 py-1 text-[15px] hover:text-mist-300">{playing ? 'עצירה' : 'מצגת'}</button>
            <button onClick={() => box.current?.requestFullscreen?.()} className="px-2 py-1 text-[15px] hover:text-mist-300">מסך מלא</button>
            <a href={cur.url} download className="px-2 py-1 text-[15px] hover:text-mist-300">הורדה</a>
            {isManager && (
              <ConfirmButton className="px-2 py-1 text-[15px] text-sun-200" confirmText="למחוק?" run={async () => { const r = await deleteMedia(cur.id); setIdx(null); return r; }}>
                מחיקה
              </ConfirmButton>
            )}
          </div>
          <div className="relative flex flex-1 items-center justify-center">
            <button aria-label="הקודם" onClick={() => go(-1)} className="absolute right-0 top-0 h-full w-1/5" />
            {cur.type === 'video' ? (
              <video key={cur.id} src={cur.url} controls autoPlay className="max-h-[80vh] max-w-full" onEnded={() => playing && go(1)} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cur.url} alt={cur.caption ?? ''} className="max-h-[80vh] max-w-full object-contain" />
            )}
            <button aria-label="הבא" onClick={() => go(1)} className="absolute left-0 top-0 h-full w-1/5" />
          </div>
          <div className="p-4 text-center text-sm">
            {cur.caption}
            {cur.taken_on && <span className="ms-2 opacity-60">{new Date(cur.taken_on).toLocaleDateString('he-IL')}</span>}
          </div>
        </div>
      )}
    </>
  );
}

function UploadForm({ albums }: { albums: Album[] }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr(null);
    try {
      let n = 0;
      for (const file of files) {
        n++;
        setProgress(`${n}/${files.length}`);
        const isVideo = file.type.startsWith('video/');
        if (isVideo && file.size > 1024 ** 3) throw new Error(`${file.name}: סרטון עד 1GB`);
        const blob = isVideo ? file : await resizeImage(file);
        const path = await uploadFile('gallery', blob, isVideo ? file.name : file.name.replace(/\.[^.]+$/, '.jpg'));
        const r = await saveMedia({
          album_id: String(f.get('album') || '') || null,
          type: isVideo ? 'video' : 'image',
          file_path: path,
          caption: String(f.get('caption') || '') || null,
          taken_on: String(f.get('taken_on') || '') || null,
        });
        if (r?.error) throw new Error(r.error);
      }
      setFiles([]);
      setProgress('הועלה');
      router.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'שגיאה');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple onChange={(e) => setFiles([...(e.target.files ?? [])])} className="input" />
      <Field label="אלבום">
        <select name="album" className="input">
          <option value="">ללא</option>
          {albums.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
      <Field label="כיתוב"><input name="caption" className="input" /></Field>
      <Field label="תאריך"><input type="date" name="taken_on" className="input" /></Field>
      {err && <p className="text-[14px] text-[#b4372f]">{err}</p>}
      {progress && <p className="text-[14px] text-ink-500">{progress}</p>}
      <button disabled={busy || !files.length} className="btn-primary w-full">{busy ? 'מעלה…' : `העלאה (${files.length})`}</button>
    </form>
  );
}
