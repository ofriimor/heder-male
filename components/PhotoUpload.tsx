'use client';
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Avatar from './Avatar';
import { removeMyPhoto, removeStaffPhoto, setMyPhoto, setStaffPhoto } from '@/app/(app)/actions';

/** Square-crops and shrinks the photo in the browser (320px WebP), then uploads it. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  c.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 320, 320);
  const type = c.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('x'))), type, 0.86));
}

/** With a staffId: that teacher's photo. Without: the signed-in user's own photo. */
export default function PhotoUpload({ staffId, name, src, size = 72 }: { staffId?: string; name: string; src?: string; size?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | undefined>(src);
  const router = useRouter();

  return (
    <div className="flex flex-col items-center gap-1">
      <button type="button" disabled={pending} onClick={() => input.current?.click()} className="group relative rounded-full" aria-label={preview ? 'החלפת תמונה' : 'הוספת תמונה'} title={preview ? 'החלפת תמונה' : 'הוספת תמונה'}>
        <Avatar name={name} src={preview} size={size} className={pending ? 'opacity-50' : ''} />
        <span aria-hidden className="absolute -bottom-0.5 -left-0.5 grid h-6 w-6 place-items-center rounded-full bg-teal-500 text-[16px] font-bold leading-none text-white ring-2 ring-white transition group-hover:scale-110">
          +
        </span>
      </button>
      {preview && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = staffId ? await removeStaffPhoto(staffId) : await removeMyPhoto();
              if (r?.error) return setErr(r.error);
              setPreview(undefined);
              router.refresh();
            })
          }
          className="text-[12px] text-ink-400 hover:text-[#b4372f]"
        >
          הסרה
        </button>
      )}
      {err && <p className="text-[12px] text-[#b4372f]">{err}</p>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setErr(null);
          start(async () => {
            try {
              const blob = await shrink(file);
              const fd = new FormData();
              fd.append('photo', new File([blob], 'photo', { type: blob.type }));
              const r = staffId ? await setStaffPhoto(staffId, fd) : await setMyPhoto(fd);
              if (r?.error) return setErr(r.error);
              setPreview(URL.createObjectURL(blob));
              router.refresh();
            } catch {
              setErr('לא הצלחנו לקרוא את התמונה');
            }
          });
        }}
      />
    </div>
  );
}
