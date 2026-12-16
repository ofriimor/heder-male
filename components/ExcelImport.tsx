'use client';
import { useActionState, useRef, useState, useTransition } from 'react';
import { previewImport, applyImport, type ImportPreview } from '@/app/(app)/admin/import-actions';

type State = ImportPreview | { ok?: false; error: string } | null;

/** Upload → preview of exactly what will change → apply. Nothing is written before "עדכון". */
export default function ExcelImport() {
  const form = useRef<HTMLFormElement>(null);
  const [state, preview, previewing] = useActionState<State, FormData>(previewImport, null);
  const [applying, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const p = state && 'counts' in state ? state : null;
  const nothing = p && p.addedCount + p.removedCount + p.timetableChanges + p.newStudents.length + p.newStaff.length === 0;

  return (
    <div className="space-y-5">
      <form ref={form} action={preview} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-64 flex-1 cursor-pointer items-center gap-3 rounded-lg border border-dashed border-mist-400 bg-white px-4 py-3 hover:border-teal-500">
          <span className="btn-secondary pointer-events-none">בחירת קובץ</span>
          <span className="truncate text-[15px] text-ink-500">{fileName ?? 'קובץ מערכות או גיבוי מלא (‎.xlsx)'}</span>
          <input
            name="file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
            className="sr-only"
            onChange={(e) => {
              setFileName(e.target.files?.[0]?.name ?? null);
              setDone(null);
              setErr(null);
            }}
          />
        </label>
        <button disabled={previewing} className="btn-secondary">{previewing ? 'קורא…' : 'בדיקת הקובץ'}</button>
      </form>

      {state && 'error' in state && <p className="rounded-lg bg-[#fdf3f2] px-4 py-3 text-[14px] text-[#b4372f]">{state.error}</p>}

      {p && !done && (
        <div className="space-y-4 rounded-xl border border-mist-200 bg-white p-5">
          <p className="text-[15px]">
            בקובץ: <b>{p.counts.lessons}</b> מפגשים, <b>{p.counts.students}</b> תלמידים, <b>{p.counts.staff}</b> מורים.
          </p>
          {nothing ? (
            <p className="rounded-lg bg-teal-50 px-4 py-3 text-[15px] text-teal-700">הקובץ זהה למה שכבר במערכת. אין מה לעדכן.</p>
          ) : (
            <ul className="space-y-3 text-[15px]">
              {p.addedCount > 0 && <Change tone="add" title={`${p.addedCount} מפגשים חדשים`} items={p.added} more={p.addedCount - p.added.length} />}
              {p.removedCount > 0 && <Change tone="remove" title={`${p.removedCount} מפגשים יוסרו`} items={p.removed} more={p.removedCount - p.removed.length} note="דיווחי היומן של מפגשים שיוסרו יימחקו איתם." />}
              {p.newStudents.length > 0 && <Change tone="add" title={`${p.newStudents.length} תלמידים חדשים`} items={p.newStudents} />}
              {p.newStaff.length > 0 && <Change tone="add" title={`${p.newStaff.length} מורים חדשים`} items={p.newStaff} />}
              {p.timetableChanges > 0 && <li className="rounded-lg bg-mist-50 px-4 py-3"><b>{p.timetableChanges}</b> שינויים במערכות הכיתתיות</li>}
            </ul>
          )}
          {p.missingStudents.length > 0 && (
            <p className="text-[14px] text-ink-500">
              {p.missingStudents.length} תלמידים במערכת לא מופיעים בקובץ ({p.missingStudents.slice(0, 4).join(', ')}{p.missingStudents.length > 4 && '…'}). הם לא יימחקו. אפשר להסיר אותם ידנית מכרטיס התלמיד.
            </p>
          )}
          {p.warnings.length > 0 && (
            <details className="text-[14px] text-ink-500">
              <summary className="cursor-pointer">{p.warnings.length} הערות על הקובץ</summary>
              <ul className="mt-2 list-inside list-disc space-y-0.5">{p.warnings.map((x) => <li key={x}>{x}</li>)}</ul>
            </details>
          )}
          {!nothing && (
            <div className="flex flex-wrap items-center gap-3 border-t border-mist-100 pt-4">
              <button
                disabled={applying}
                className="btn-accent"
                onClick={() =>
                  start(async () => {
                    const r = await applyImport(new FormData(form.current!));
                    if ('result' in r) {
                      const x = r.result;
                      setDone(`עודכן: ${x.added} מפגשים נוספו, ${x.updated} עודכנו, ${x.removed} הוסרו, ${x.new_students} תלמידים חדשים, ${x.timetable} שינויים במערכות הכיתתיות.`);
                    } else setErr(r.error);
                  })
                }
              >
                {applying ? 'מעדכן…' : 'עדכון המערכת'}
              </button>
              <span className="text-[13px] text-ink-400">כל שינוי נרשם בהיסטוריה ואפשר לבטל אותו.</span>
            </div>
          )}
          {err && <p className="text-[14px] text-[#b4372f]">{err}</p>}
        </div>
      )}
      {done && <p className="rounded-lg bg-teal-50 px-4 py-3 text-[15px] text-teal-700">{done}</p>}
    </div>
  );
}

function Change({ tone, title, items, more = 0, note }: { tone: 'add' | 'remove'; title: string; items: string[]; more?: number; note?: string }) {
  return (
    <li className={tone === 'add' ? 'rounded-lg bg-teal-50 px-4 py-3' : 'rounded-lg bg-sun-100 px-4 py-3'}>
      <b>{title}</b>
      <ul className="mt-1 space-y-0.5 text-[14px] text-ink-600">
        {items.map((x) => <li key={x}>{x}</li>)}
        {more > 0 && <li className="text-ink-400">ועוד {more}</li>}
      </ul>
      {note && <p className="mt-1 text-[13px] text-ink-500">{note}</p>}
    </li>
  );
}
