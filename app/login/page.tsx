'use client';
import { useActionState, useEffect, useState } from 'react';
import { startAuthentication } from '@simplewebauthn/browser';
import { passkeyLoginOptions, passkeyLoginVerify } from '@/lib/passkeys';
import { PASSKEY_FLAG, bioAvailable, bioName } from '@/lib/bio';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import Link from 'next/link';
import { staffLogin } from './actions';
import { Mark, Wordmark } from '@/components/Logo';
import Credit from '@/components/Credit';

export default function LoginPage() {
  const [tab, setTab] = useState<'staff' | 'student'>('staff');
  const [state, action, pending] = useActionState(staffLogin, null);
  const [code, setCode] = useState('');
  const [sErr, setSErr] = useState<string | null>(null);
  const [sBusy, setSBusy] = useState(false);
  const router = useRouter();
  const [bio, setBio] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioErr, setBioErr] = useState<string | null>(null);

  async function bioLogin(auto = false) {
    setBioBusy(true);
    setBioErr(null);
    try {
      const optionsJSON = await passkeyLoginOptions();
      const res = await startAuthentication({ optionsJSON });
      const r = await passkeyLoginVerify(res);
      if (r.ok) {
        try {
          localStorage.setItem(PASSKEY_FLAG, '1');
        } catch {}
        try {
          sessionStorage.setItem('mila_play', '1');
        } catch {}
        router.replace('/');
        return;
      }
      setBioErr(r.error ?? 'הזיהוי לא הצליח');
    } catch (e) {
      const n = (e as { name?: string })?.name;
      if (!auto && n !== 'NotAllowedError' && n !== 'AbortError') setBioErr('הזיהוי לא הצליח');
    }
    setBioBusy(false);
  }

  useEffect(() => {
    bioAvailable().then((ok) => {
      if (!ok) return;
      setBio(bioName());
      // On a device that already uses Face ID here, ask right away (the system may require a tap first).
      try {
        if (localStorage.getItem(PASSKEY_FLAG)) void bioLogin(true);
      } catch {}
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function studentLogin(e: React.FormEvent) {
    e.preventDefault();
    setSBusy(true);
    setSErr(null);
    const r = await fetch('/api/student-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
    setSBusy(false);
    if (r.ok) {
      try {
        sessionStorage.setItem('mila_play', '1');
      } catch {}
      router.replace('/me');
    }
    else setSErr(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'שגיאה');
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-sun-200 px-4 py-8">
      <div className="login-in w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <Mark size={88} />
          <Wordmark className="mt-4 font-display text-5xl text-ink-800" />
          <div className="mt-1.5 text-xl font-medium text-ink-600">מרחב למידה אחר</div>
          <p className="mt-3 max-w-[19rem] text-[14px] leading-relaxed text-ink-600">
            חדר בתוך בית הספר שבו כל תלמיד/ה לומד/ת לפי מערכת אישית וקבועה, בקבוצה קטנה ועם צוות שמלווה אותו/ה לאורך השנה.
          </p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_24px_60px_rgba(18,53,78,0.14)] sm:p-7">
          <div className="seg mb-7 flex w-full">
            <button type="button" onClick={() => setTab('staff')} className={clsx('seg-item flex-1 py-2', tab === 'staff' && 'seg-item-on')}>צוות</button>
            <button type="button" onClick={() => setTab('student')} className={clsx('seg-item flex-1 py-2', tab === 'student' && 'seg-item-on')}>תלמיד/ה</button>
          </div>

          {tab === 'staff' ? (
            <form
              action={action}
              onSubmit={() => {
                try {
                  sessionStorage.setItem('mila_play', '1');
                } catch {}
              }}
              className="space-y-4"
            >
              {bio && (
                <>
                  <button type="button" onClick={() => bioLogin()} disabled={bioBusy} className="btn-accent h-12 w-full text-[16px]">
                    {bioBusy ? 'מזהים…' : `כניסה עם ${bio}`}
                  </button>
                  {bioErr && <p className="text-[14px] text-[#b4372f]">{bioErr}</p>}
                  <div className="flex items-center gap-3 py-1 text-[13px] text-ink-400">
                    <span className="h-px flex-1 bg-mist-200" />
                    או עם טלפון וסיסמה
                    <span className="h-px flex-1 bg-mist-200" />
                  </div>
                </>
              )}
              <div>
                <label className="label" htmlFor="email">מספר טלפון</label>
                <input id="email" name="email" type="text" inputMode="email" dir="ltr" autoComplete="username webauthn" placeholder="050-0000000" required className="input h-11" />
              </div>
              <div>
                <label className="label" htmlFor="password">סיסמה</label>
                <input id="password" name="password" type="password" dir="ltr" autoComplete="current-password" required className="input h-11" />
              </div>
              {state?.error && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
              <button disabled={pending} className="btn-primary h-11 w-full text-[15px]">{pending ? 'נכנסים…' : 'כניסה'}</button>
              <p className="pt-2 text-center text-[14px] text-ink-500">
                קיבלת קוד הזמנה? <Link href="/join" className="link">להצטרפות</Link>
              </p>
            </form>
          ) : (
            <form onSubmit={studentLogin} className="space-y-4">
              <label className="label" htmlFor="code">הקוד האישי שלך (6 ספרות)</label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={8}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="input h-14 text-center font-display text-3xl tracking-[0.4em]"
                dir="ltr"
              />
              {sErr && <p className="text-[14px] text-[#b4372f]">{sErr}</p>}
              <button disabled={sBusy || code.length < 4} className="btn-accent h-11 w-full text-[15px]">{sBusy ? 'בודקים…' : 'כניסה'}</button>
            </form>
          )}
        </div>
        <Credit className="mt-8" />
      </div>
    </main>
  );
}
