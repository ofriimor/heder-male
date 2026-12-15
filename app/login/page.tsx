'use client';
import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { staffLogin } from './actions';
import Logo, { Mark } from '@/components/Logo';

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
    const r = await fetch('/api/student-login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    setSBusy(false);
    if (r.ok) router.replace('/me');
    else setSErr(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'שגיאה');
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_520px]">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-ink-800 p-14 text-white lg:flex">
        <Mark tone="light" className="text-[120px]" />
        <div>
          <p className="max-w-md font-display text-[34px] leading-tight">
            מרחב למידה אחר.
            <br />
            <span className="text-mist-400">מערכת אחת לכל מה שקורה בחדר.</span>
          </p>
          <p className="mt-6 text-[15px] text-mist-400">חטיבת הביניים איש שלום · כפר יונה</p>
        </div>
        {/* quiet timetable grid as texture */}
        <div aria-hidden className="pointer-events-none absolute -left-10 top-1/2 grid -translate-y-1/2 grid-cols-5 gap-2 opacity-[0.07]">
          {Array.from({ length: 35 }).map((_, i) => (
            <span key={i} className={clsx('h-10 w-16 border border-white', (i === 12 || i === 23) && 'bg-white')} />
          ))}
        </div>
      </section>

      {/* Form */}
      <section className="flex flex-col justify-center bg-white px-6 py-12 sm:px-14">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-12 lg:hidden"><Logo size="lg" /></div>
          <h1 className="mb-2">כניסה</h1>
          <p className="mb-8 text-[15px] text-ink-500">פרטי הכניסה מתקבלים מאחראית החדר.</p>

          <div className="seg mb-7 flex w-full">
            <button type="button" onClick={() => setTab('staff')} className={clsx('seg-item flex-1 py-2', tab === 'staff' && 'seg-item-on')}>צוות</button>
            <button type="button" onClick={() => setTab('student')} className={clsx('seg-item flex-1 py-2', tab === 'student' && 'seg-item-on')}>תלמיד/ה</button>
          </div>

          {tab === 'staff' ? (
            <form action={action} className="space-y-4">
              <div>
                <label className="label" htmlFor="email">אימייל</label>
                <input id="email" name="email" type="email" dir="ltr" autoComplete="username" required className="input" />
              </div>
              <div>
                <label className="label" htmlFor="password">סיסמה</label>
                <input id="password" name="password" type="password" dir="ltr" autoComplete="current-password" required className="input" />
              </div>
              {state?.error && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
              <button disabled={pending} className="btn-primary h-11 w-full text-[15px]">{pending ? 'נכנסים…' : 'כניסה'}</button>
            </form>
          ) : (
            <form onSubmit={studentLogin} className="space-y-4">
              <label className="label" htmlFor="code">הקוד האישי שלך</label>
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
              <button disabled={sBusy || code.length < 4} className="btn-primary h-11 w-full text-[15px]">{sBusy ? 'בודקים…' : 'כניסה'}</button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
