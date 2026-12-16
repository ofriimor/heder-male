'use client';
import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import Link from 'next/link';
import { staffLogin } from './actions';
import { Lockup } from '@/components/Logo';
import School from '@/components/School';

export default function LoginPage() {
  const [tab, setTab] = useState<'staff' | 'student'>('staff');
  const [state, action, pending] = useActionState(staffLogin, null);
  const [code, setCode] = useState('');
  const [sErr, setSErr] = useState<string | null>(null);
  const [sBusy, setSBusy] = useState(false);
  const router = useRouter();

  async function studentLogin(e: React.FormEvent) {
    e.preventDefault();
    setSBusy(true);
    setSErr(null);
    const r = await fetch('/api/student-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
    setSBusy(false);
    if (r.ok) router.replace('/me');
    else setSErr(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'שגיאה');
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Brand side */}
      <section className="relative flex flex-col justify-between overflow-hidden bg-sun-200 px-8 py-8 sm:px-14 lg:py-14">
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-28 hidden h-80 w-80 rounded-full bg-teal-500 lg:block" />
        <div aria-hidden className="pointer-events-none absolute bottom-24 left-40 hidden h-10 w-10 rounded-lg bg-ink-800 lg:block" />
        <div className="relative">
          <Lockup width={420} className="h-auto w-[260px] sm:w-[360px] lg:w-[420px]" />
          <School className="mt-5 lg:hidden" />
        </div>
        <div className="relative mt-10 hidden max-w-md lg:block">
          <p className="font-display text-[30px] leading-snug text-ink-800">כִּי עוֹד אַאֲמִין גַּם בָּאָדָם</p>
          <p className="mt-2 text-[15px] text-ink-600">שאול טשרניחובסקי · מתוך חזון בית הספר</p>
          <School className="mt-8" />
        </div>
      </section>

      {/* Form side */}
      <section className="flex flex-col justify-center bg-white px-6 py-12 sm:px-14">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="mb-2">כניסה</h1>
          <p className="mb-8 text-[15px] text-ink-500">צוות נכנס עם מספר טלפון וסיסמה. תלמידים עם הקוד האישי.</p>

          <div className="seg mb-7 flex w-full">
            <button type="button" onClick={() => setTab('staff')} className={clsx('seg-item flex-1 py-2', tab === 'staff' && 'seg-item-on')}>צוות</button>
            <button type="button" onClick={() => setTab('student')} className={clsx('seg-item flex-1 py-2', tab === 'student' && 'seg-item-on')}>תלמיד/ה</button>
          </div>

          {tab === 'staff' ? (
            <form action={action} className="space-y-4">
              <div>
                <label className="label" htmlFor="email">מספר טלפון</label>
                <input id="email" name="email" type="text" inputMode="email" dir="ltr" autoComplete="username" placeholder="050-0000000" required className="input h-11" />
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
      </section>
    </main>
  );
}
