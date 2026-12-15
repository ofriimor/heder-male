'use client';
import { useTransition, useState } from 'react';
import { ActionForm, Field, Select } from './ui';
import { inviteUser, saveStaff, setUserRole, linkUserStaff, undoAudit } from '@/app/(app)/actions';
import { ROLE_LABEL } from '@/lib/constants';
import type { Staff } from '@/lib/data';

export function InviteForm() {
  return (
    <ActionForm action={inviteUser} submit="שליחת הזמנה">
      <Field label="שם מלא"><input name="full_name" required className="input" /></Field>
      <Field label="אימייל"><input name="email" type="email" dir="ltr" required className="input" /></Field>
      <Field label="הרשאה"><Select name="role" defaultValue="staff" options={Object.entries(ROLE_LABEL)} /></Field>
      <p className="text-[14px] text-ink-500">המשתמש/ת יקבלו מייל עם קישור לבחירת סיסמה.</p>
    </ActionForm>
  );
}

export function StaffForm({ s }: { s?: Staff }) {
  return (
    <ActionForm action={saveStaff}>
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="שם"><input name="name" defaultValue={s?.name} required className="input" /></Field>
        <Field label="תפקיד"><input name="role_title" defaultValue={s?.role_title ?? ''} className="input" /></Field>
        <Field label="טלפון"><input name="phone" dir="ltr" defaultValue={s?.phone ?? ''} className="input" /></Field>
        <Field label="סדר"><input name="sort" type="number" defaultValue={s?.sort ?? 0} className="input" /></Field>
        <Field label='שעות מל"א'><input name="mila_hours" type="number" step="0.5" min="0" max="99" defaultValue={s?.mila_hours ?? 0} className="input" /></Field>
        <Field label="שעות פרטני"><input name="individual_hours" type="number" step="0.5" min="0" max="99" defaultValue={s?.individual_hours ?? 0} className="input" /></Field>
      </div>
      <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="is_lead" defaultChecked={s?.is_lead} className="accent-teal-500" /> מורה מוביל/ה בחדר</label>
    </ActionForm>
  );
}

export function UserRow({
  u,
  staff,
}: {
  u: { id: string; email: string; full_name: string; role: string; staff_id: string | null };
  staff: Staff[];
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (p: Promise<{ error?: string } | null>) => start(async () => setErr((await p)?.error ?? null));
  return (
    <tr className="border-b border-mist-100 last:border-0">
      <td className="td">
        <div className="font-medium">{u.full_name || '—'}</div>
        <div className="text-[13px] text-ink-400" dir="ltr">{u.email}</div>
        {err && <div className="text-[13px] text-[#b4372f]">{err}</div>}
      </td>
      <td className="td">
        <select disabled={pending} defaultValue={u.role} onChange={(e) => run(setUserRole(u.id, e.target.value))} className="input h-8">
          {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </td>
      <td className="td">
        <select disabled={pending} defaultValue={u.staff_id ?? ''} onChange={(e) => run(linkUserStaff(u.id, e.target.value || null))} className="input h-8">
          <option value="">—</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </td>
    </tr>
  );
}

export function UndoButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  return (
    <button
      disabled={pending || !!done}
      onClick={() => start(async () => setDone((await undoAudit(id))?.error ?? 'בוטל'))}
      className="text-[13px] text-teal-600 disabled:text-ink-300"
    >
      {done ?? 'ביטול'}
    </button>
  );
}
