'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Field } from './ui';
import { saveMaterial } from '@/app/(app)/actions';
import { uploadFile } from '@/lib/upload';

const MAX = 90 * 1024 * 1024;

export default function MaterialUpload({ grades, subjects }: { grades: string[]; subjects: string[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const grade = String(f.get('grade') ?? '').trim();
    const subject = String(f.get('subject') ?? '').trim();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'link') {
        const r = await saveMaterial({ grade, subject, kind: 'link', title: String(f.get('title') ?? ''), url: String(f.get('url') ?? '') });
        if (r?.error) throw new Error(r.error);
      } else {
        if (!files.length) throw new Error('בחרו קובץ');
        for (const file of files) {
          if (file.size > MAX) throw new Error(`${file.name} גדול מ-90MB`);
          const path = await uploadFile('materials', file, file.name);
          const r = await saveMaterial({ grade, subject, kind: 'file', title: file.name.replace(/\.[^.]+$/, ''), file_path: path, mime: file.type, size: file.size });
          if (r?.error) throw new Error(r.error);
        }
      }
      setFiles([]);
      e.currentTarget?.reset();
      setMsg('נשמר');
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'שגיאה');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="seg flex w-full">
        {(['file', 'link'] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`seg-item flex-1 ${mode === m ? 'seg-item-on' : ''}`}>
            {m === 'file' ? 'קובץ' : 'קישור'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="שכבה">
          <input name="grade" list="grades" required className="input" placeholder="ז" />
          <datalist id="grades">{grades.map((g) => <option key={g} value={g} />)}</datalist>
        </Field>
        <Field label="מקצוע">
          <input name="subject" list="subjects" required className="input" />
          <datalist id="subjects">{subjects.map((g) => <option key={g} value={g} />)}</datalist>
        </Field>
      </div>
      {mode === 'link' ? (
        <>
          <Field label="כותרת"><input name="title" required className="input" /></Field>
          <Field label="קישור"><input name="url" type="url" dir="ltr" required placeholder="https://" className="input" /></Field>
        </>
      ) : (
        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); setFiles([...e.dataTransfer.files]); }}
          className={`flex cursor-pointer flex-col items-center gap-2 rounded border border-dashed p-8 text-center text-[15px] text-ink-500 transition ${drag ? 'border-teal-500 bg-teal-50' : 'border-mist-400'}`}
        >
          {files.length ? files.map((f) => f.name).join(', ') : 'גררו קבצים לכאן או לחצו לבחירה (עד 90MB)'}
          <input type="file" multiple className="hidden" onChange={(e) => setFiles([...(e.target.files ?? [])])} />
        </label>
      )}
      {msg && <p className="text-[14px] text-ink-600">{msg}</p>}
      <button disabled={busy} className="btn-primary w-full">{busy ? 'מעלה…' : 'הוספה'}</button>
    </form>
  );
}
