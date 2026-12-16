'use client';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { join, type JoinState } from './actions';
import { Mark, Wordmark } from '@/components/Logo';

const ROLE: Record<string, string> = { manager: 'אדמין', staff: 'צוות', viewer: 'צפייה בלבד' };

/** Sign-up with an invite code: code → who are you → phone + password. No email. */
export default function JoinPage() {
  const [state, act, busy] = useActionState<JoinState, FormData>(join, null);
  const [code, setCode] = useState('');
  const [who, setWho] = useState('');
  const [show, setShow] = useState(false);

  return (
    <main className="flex min-h-screen items-start justify-center bg-sun-200 px-4 py-10 sm:items-center">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <Mark size={48} />
          <div>
            <div className="font-display text-2xl text-ink-800">הצטרפות לחדר <Wordmark /></div>
            <div className="text-[14px] text-ink-600">עם קוד ההזמנה שקיבלת</div>
          </div>
        </div>

        <div className="panel p-6 shadow-[0_20px_50px_rgba(18,53,78,0.12)]">
          {state?.step !== 'details' ? (
            <form action={act} className="space-y-4">
              <label className="label" htmlFor="code">קוד הזמנה (8 ספרות)</label>
              <input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                className="input h-14 text-center font-display text-3xl tracking-[0.3em]"
                dir="ltr"
              />
              {state?.error && state.step !== 'details' && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
              <button disabled={busy || code.length !== 8} className="btn-accent h-11 w-full text-[15px]">{busy ? 'בודקים…' : 'המשך'}</button>
            </form>
          ) : (
            <form action={act} className="space-y-4">
              <input type="hidden" name="code" value={state.code} />
              <input type="hidden" name="step" value="details" />
              <p className="rounded-lg bg-teal-50 px-3 py-2 text-[14px] text-teal-800">
                הקוד תקין. ההרשאה שלך: <b>{ROLE[state.role ?? 'staff']}</b>
              </p>

              <div>
                <label className="label" htmlFor="staff_id">מי את/ה?</label>
                <select id="staff_id" name="staff_id" value={who} onChange={(e) => setWho(e.target.value)} className="input h-11">
                  <option value="">השם שלי לא ברשימה</option>
                  {(state.names ?? []).map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
                {!who && <input name="full_name" placeholder="שם מלא" required className="input mt-2 h-11" />}
              </div>

              <div>
                <label className="label" htmlFor="phone">מספר טלפון</label>
                <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="050-0000000" required className="input h-11" dir="ltr" />
                <p className="mt-1 text-[12px] text-ink-400">איתו נכנסים לאתר. לא נשלחות הודעות.</p>
              </div>

              <div>
                <label className="label" htmlFor="password">סיסמה (8 תווים לפחות)</label>
                <div className="relative">
                  <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="new-password" minLength={8} required className="input h-11 pl-16" dir="ltr" />
                  <button type="button" onClick={() => setShow((x) => !x)} className="absolute inset-y-0 left-2 text-[13px] font-semibold text-teal-600">
                    {show ? 'הסתרה' : 'הצגה'}
                  </button>
                </div>
              </div>

              {state.error && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
              <button disabled={busy} className="btn-primary h-11 w-full text-[15px]">{busy ? 'יוצרים…' : 'יצירת המשתמש וכניסה'}</button>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-[14px] text-ink-600">
          כבר יש לך משתמש? <Link href="/login" className="link">לכניסה</Link>
        </p>
      </div>
    </main>
  );
}
