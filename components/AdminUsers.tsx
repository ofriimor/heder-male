'use client';
import { useState, useTransition } from 'react';
import { Field, Select, Modal, ConfirmButton } from './ui';
import { createInvite, cancelInvite, resetUserPassword, setUserRole, linkUserStaff, removeUser, type Result } from '@/app/(app)/actions';
import { ROLE_LABEL } from '@/lib/constants';
import { loginLabel } from '@/lib/display';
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

/** Invite instead of typing names and emails: pick a role, get an 8-digit code, send it on WhatsApp. */
export function InviteForm() {
  const [role, setRole] = useState('staff');
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const pretty = code ? `${code.slice(0, 4)} ${code.slice(4)}` : '';
  const message = `הוזמנת לאתר של חדר מל"א.\nהקוד שלך: ${pretty}\nנכנסים כאן: ${site}/join\nהקוד לשימוש אחד ותקף לשבוע.`;

  if (code)
    return (
      <div className="space-y-4">
        <div className="rounded-xl bg-sun-200 px-4 py-5 text-center">
          <div className="text-[13px] font-semibold text-ink-600">קוד הזמנה · {ROLE_LABEL[role]}</div>
          <div className="num mt-2 select-all text-4xl tracking-[0.15em]" dir="ltr">{pretty}</div>
          <div className="mt-2 text-[13px] text-ink-500">לשימוש אחד · תקף לשבוע</div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className="btn-accent text-center">שליחה בוואטסאפ</a>
          <button
            type="button"
            className="btn-secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(message).catch(() => {});
              setCopied(true);
            }}
          >
            {copied ? 'הועתק' : 'העתקת ההודעה'}
          </button>
        </div>
        <p className="text-[13px] text-ink-500">מי שמקבל/ת את הקוד נכנס/ת לקישור, בוחר/ת את השם שלה, מספר טלפון וסיסמה, וזהו.</p>
      </div>
    );

  return (
    <div className="space-y-4">
      <div>
        <div className="label mb-2">איזו הרשאה?</div>
        <div className="space-y-2">
          {[
            ['manager', 'אדמין', 'מוסיף/ה, משנה ומוחק/ת מורים, תלמידים, מערכת ומשתמשים'],
            ['staff', 'צוות', 'רואה הכול וכותב/ת ביומן השיעורים'],
            ['viewer', 'צפייה בלבד', 'רואה הכול, לא משנה כלום'],
          ].map(([v, l, d]) => (
            <label key={v} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition ${role === v ? 'border-teal-500 bg-teal-50' : 'border-mist-200 hover:border-mist-300'}`}>
              <input type="radio" name="role" value={v} checked={role === v} onChange={() => setRole(v)} className="mt-1 accent-teal-500" />
              <span>
                <span className="block font-semibold">{l}</span>
                <span className="block text-[13px] text-ink-500">{d}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      {err && <p className="text-[14px] text-[#b4372f]">{err}</p>}
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await createInvite(role);
            if (r?.value) setCode(r.value);
            else setErr(r?.error ?? 'שגיאה');
          })
        }
        className="btn-primary w-full"
      >
        {pending ? 'יוצר…' : 'יצירת קוד הזמנה'}
      </button>
    </div>
  );
}

export function InviteRowView({ id, role, expires }: { id: string; role: string; expires: string }) {
  const [pending, start] = useTransition();
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3 text-[14px] sm:px-5">
      <span>
        קוד הזמנה פתוח · <b>{ROLE_LABEL[role]}</b>
        <span className="mr-2 text-ink-400">בתוקף עד {new Date(expires).toLocaleDateString('he-IL')}</span>
      </span>
      <button disabled={pending} onClick={() => start(async () => void (await cancelInvite(id)))} className="text-ink-400 hover:text-[#b4372f]">
        ביטול
      </button>
    </li>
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
        <div className="text-[13px] text-ink-400" dir="ltr">{loginLabel(u.email)}</div>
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
            <OneTimePassword email={loginLabel(u.email)} password={pwd} />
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
