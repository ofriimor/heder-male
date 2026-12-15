'use client';
import { ActionForm, Field, Select } from './ui';
import { saveStudent } from '@/app/(app)/actions';
import { SCHEDULE_TYPE, STUDENT_STATUS } from '@/lib/constants';
import type { Student } from '@/lib/data';

export default function StudentForm({ s }: { s?: Student }) {
  return (
    <ActionForm action={saveStudent}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="שם מלא"><input name="name" defaultValue={s?.name} required className="input" /></Field>
        <Field label="כיתה"><input name="class" defaultValue={s?.class} required placeholder="ז1" className="input" /></Field>
        <Field label="סטטוס"><Select name="status" defaultValue={s?.status ?? 'active'} options={Object.entries(STUDENT_STATUS)} /></Field>
        <Field label="סוג מערכת"><Select name="schedule_type" defaultValue={s?.schedule_type ?? 'regular'} options={Object.entries(SCHEDULE_TYPE)} /></Field>
      </div>
      <Field label="הערת מערכת"><input name="schedule_note" defaultValue={s?.schedule_note ?? ''} className="input" /></Field>
      <Field label="מטרה אישית"><textarea name="personal_goal" defaultValue={s?.personal_goal ?? ''} rows={2} className="input" /></Field>
      <Field label="הערה"><textarea name="note" defaultValue={s?.note ?? ''} rows={2} className="input" /></Field>
      <label className="flex items-center gap-2 text-[15px]">
        <input type="checkbox" name="questionnaire_done" defaultChecked={s?.questionnaire_done} className="accent-teal-500" /> מילא/ה שאלון
      </label>
    </ActionForm>
  );
}
