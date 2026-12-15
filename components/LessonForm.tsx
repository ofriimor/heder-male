'use client';
import { useMemo, useState, useTransition } from 'react';
import { ActionForm, ConfirmButton, Field, Select } from './ui';
import { saveLesson, deleteLesson, cancelOnce, type Result } from '@/app/(app)/actions';
import { DAYS, HOURS, LESSON_STATUS, SCHOOL_DAYS } from '@/lib/constants';
import type { Lesson, Staff, Student } from '@/lib/data';

export default function LessonForm({
  lesson,
  staff,
  students,
  preset,
}: {
  lesson?: Lesson;
  staff: Staff[];
  students: Student[];
  preset?: { day: number; hour: number };
}) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set(lesson?.student_ids ?? []));
  const [cancelDate, setCancelDate] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const filtered = useMemo(
    () => students.filter((s) => s.status !== 'inactive' && (s.name.includes(q) || s.class.includes(q))),
    [students, q],
  );
  const staffOpts = staff.map((s) => [s.id, s.name] as [string, string]);
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="space-y-5">
      <ActionForm action={saveLesson}>
        {lesson && <input type="hidden" name="id" value={lesson.id} />}
        {[...picked].map((id) => <input key={id} type="hidden" name="student_ids" value={id} />)}
        <div className="grid grid-cols-2 gap-3">
          <Field label="יום">
            <Select name="day" defaultValue={String(lesson?.day ?? preset?.day ?? 1)} options={SCHOOL_DAYS.map((d) => [String(d), DAYS[d]])} />
          </Field>
          <Field label="שעה">
            <Select name="hour" defaultValue={String(lesson?.hour ?? preset?.hour ?? 1)} options={HOURS.map((h) => [String(h.n), `${h.n} (${h.from})`])} />
          </Field>
          <Field label="נושא / מקצוע"><input name="subject" defaultValue={lesson?.subject ?? ''} required className="input" /></Field>
          <Field label="כיתה"><input name="class" defaultValue={lesson?.class ?? ''} placeholder="למשל ז1" className="input" /></Field>
          <Field label="מורה"><Select name="teacher_id" defaultValue={lesson?.teacher_id} options={staffOpts} empty="—" /></Field>
          <Field label="מורה נוסף/ת"><Select name="co_teacher_id" defaultValue={lesson?.co_teacher_id} options={staffOpts} empty="—" /></Field>
          <Field label="יוצאים משיעור"><input name="replaces" defaultValue={lesson?.replaces ?? ''} className="input" /></Field>
          <Field label="יוצאים מחדר"><input name="from_room" defaultValue={lesson?.from_room ?? ''} className="input" /></Field>
          <Field label="סטטוס">
            <Select name="status" defaultValue={lesson?.status ?? 'active'} options={Object.entries(LESSON_STATUS)} />
          </Field>
          <Field label="הערה"><input name="note" defaultValue={lesson?.note ?? ''} className="input" /></Field>
        </div>
        <label className="flex items-center gap-2 text-[15px]">
          <input type="checkbox" name="needs_check" defaultChecked={lesson?.needs_check} className="accent-teal-500" /> לסמן לבדיקה
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label">תלמידים ({picked.size})</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש" className="input h-8 w-40" />
          </div>
          <div className="max-h-48 overflow-y-auto rounded border border-mist-300">
            {filtered.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-[15px] hover:bg-mist-50">
                <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} className="accent-teal-500" />
                {s.name} <span className="text-[13px] text-ink-400">{s.class}</span>
              </label>
            ))}
          </div>
        </div>
      </ActionForm>

      {lesson && (
        <div className="space-y-3 border-t border-mist-200 pt-4">
          <div className="flex items-end gap-2">
            <Field label="ביטול חד-פעמי בתאריך">
              <input type="date" value={cancelDate} onChange={(e) => setCancelDate(e.target.value)} className="input" />
            </Field>
            <button
              type="button"
              disabled={!cancelDate || pending}
              className="btn-secondary"
              onClick={() =>
                start(async () => {
                  const r: Result = await cancelOnce([lesson.id], cancelDate);
                  setMsg(r?.error ?? 'השיעור סומן כמבוטל בתאריך זה');
                })
              }
            >
              ביטול לתאריך
            </button>
          </div>
          {msg && <p className="text-[13px] text-ink-500">{msg}</p>}
          <ConfirmButton run={() => deleteLesson(lesson.id)}>מחיקת המפגש לצמיתות</ConfirmButton>
        </div>
      )}
    </div>
  );
}
