'use client';
import { ActionForm, Field } from './ui';
import { saveStaff } from '@/app/(app)/actions';
import type { Staff } from '@/lib/data';

export default function StaffForm({ s }: { s?: Staff }) {
  return (
    <ActionForm action={saveStaff}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <Field label="שם מלא"><input name="name" defaultValue={s?.name} required className="input" /></Field>
      <Field label="מקצועות (מופרדים בפסיק)"><input name="subjects" defaultValue={s?.subjects ?? ''} placeholder="שפה, לשון, היסטוריה" className="input" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="תפקיד"><input name="role_title" defaultValue={s?.role_title ?? ''} className="input" /></Field>
        <Field label="טלפון"><input name="phone" dir="ltr" defaultValue={s?.phone ?? ''} className="input" /></Field>
      </div>
      <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="is_lead" defaultChecked={s?.is_lead} className="accent-teal-500" /> מוביל/ה את החדר</label>
      <p className="text-[13px] text-ink-400">אם לא ממלאים מקצועות, הם מחושבים אוטומטית מהמערכת.</p>
    </ActionForm>
  );
}
