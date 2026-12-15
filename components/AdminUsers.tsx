'use client';
import { useActionState, useState, useTransition } from 'react';
import { Field, Select, Modal, ConfirmButton } from './ui';
import { createUser, resetUserPassword, setUserRole, linkUserStaff, removeUser, type Result } from '@/app/(app)/actions';
import { ROLE_LABEL } from '@/lib/constants';
import type { UserRow, Staff } from '@/lib/data';

function OneTimePassword({ email, password }: { email?: string; password: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3 rounded-xl bg-teal-50 p-4">
      <div className="text-[14px] text-ink-600">סיסמה זמנית{email && <> ל-<b dir="ltr">{email}</b></>}. תוצג רק עכשיו. בכניסה הראשונה תתבקש החלפה.</div>
      <div className="num select-all text-2xl tracking-wider text-teal-700" dir="ltr">{password}</div>
      <button
        type="button"
        className="btn-secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(password).catch(() => {});
          setCopied(true);
        }}
      >
        {copied ? 'הועתק' : 'העתקת הסיסמה'}
      </button>
    </div>
  );
}

export function CreateUserForm({ staff }: { staff: Staff[] }) {
  const [state, action, pending] = useActionState<Result, FormData>(createUser, null);
  const [email, setEmail] = useState('');
  if (state?.value) return <OneTimePassword email={email} password={state.value} />;
  return (
    <form action={action} className="space-y-3">
      <Field label="שם מלא"><input name="full_name" required className="input" /></Field>
      <Field label="אימייל"><input name="email" type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="הרשאה"><Select name="role" defaultValue="staff" options={[['staff', 'צוות'], ['manager', 'אדמין'], ['viewer', 'צפייה בלבד']]} /></Field>
        <Field label="מקושר/ת למורה"><Select name="staff_id" options={staff.map((s) => [s.id, s.name])} empty="לפי שם / ללא" /></Field>
      </div>
      <p className="text-[13px] text-ink-400">אדמין יכול/ה לערוך מערכת, תלמידים, מורים ומשתמשים. צוות מדווח/ת ביומן ומתעד/ת תלמידים.</p>
      {state?.error && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? 'יוצר…' : 'יצירת משתמש'}</button>
    </form>
  );
}

export function UserRowView({ u, staff, me }: { u: UserRow; staff: Staff[]; me: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [pwd, setPwd] = useState<string | null>(null);
  const run = (p: Promise<Result>) => start(async () => setErr((await p)?.error ?? null));
  return (
    <li className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_140px_180px_auto] sm:items-center sm:px-5">
      <div>
        <div className="font-semibold">{u.full_name || '—'} {u.id === me && <span className="text-[13px] font-normal text-ink-400">(את/ה)</span>}</div>
        <div className="text-[13px] text-ink-400" dir="ltr">{u.email}</div>
        <div className="text-[12px] text-ink-300">
          {u.must_change_password ? 'טרם נכנס/ה בפעם הראשונה' : u.last_sign_in_at ? `כניסה אחרונה ${new Date(u.last_sign_in_at).toLocaleDateString('he-IL')}` : ''}
        </div>
        {err && <div className="text-[13px] text-[#b4372f]">{err}</div>}
      </div>
      <select disabled={pending || u.id === me} defaultValue={u.role} onChange={(e) => run(setUserRole(u.id, e.target.value))} className="input h-9" aria-label="הרשאה">
        {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <select disabled={pending} defaultValue={u.staff_id ?? ''} onChange={(e) => run(linkUserStaff(u.id, e.target.value || null))} className="input h-9" aria-label="מורה מקושר">
        <option value="">לא מקושר/ת למורה</option>
        {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <div className="flex gap-3 text-[13px] text-ink-400">
        <Modal title={`סיסמה חדשה · ${u.full_name}`} trigger={<button className="hover:text-ink-800">סיסמה</button>}>
          {pwd ? (
            <OneTimePassword email={u.email} password={pwd} />
          ) : (
            <button className="btn-primary w-full" onClick={async () => { const r = await resetUserPassword(u.id); if (r?.value) setPwd(r.value); else setErr(r?.error ?? 'שגיאה'); }}>
              יצירת סיסמה זמנית חדשה
            </button>
          )}
        </Modal>
        {u.id !== me && <ConfirmButton className="hover:text-[#b4372f]" run={() => removeUser(u.id)}>הסרה</ConfirmButton>}
      </div>
    </li>
  );
}
