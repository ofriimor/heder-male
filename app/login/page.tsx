'use client';
/* eslint-disable @next/next/no-img-element */
import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import Link from 'next/link';
import { staffLogin } from './actions';
import { Mark, Wordmark } from '@/components/Logo';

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
    <main className="flex min-h-screen flex-col items-center justify-center bg-sun-200 px-4 py-10">
      <div className="login-in w-full max-w-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <Mark size={88} />
          <Wordmark className="mt-4 font-display text-5xl text-ink-800" />
          <div className="mt-1.5 text-xl font-medium text-ink-600">מרחב למידה אחר</div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-[0_24px_60px_rgba(18,53,78,0.14)] sm:p-7">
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

        <figure className="mx-auto mt-9 flex max-w-xs items-center gap-4">
          <img src="/brand/school-ink.svg" alt="סמל בית הספר איש שלום" width={56} height={46} className="h-[46px] w-14 shrink-0" />
          <div className="border-r border-ink-800/15 pr-4">
            <blockquote className="font-display text-[17px] leading-snug text-ink-800">
              כִּי עוֹד אַאֲמִין גַּם בָּאָדָם,
              <br />
              גַּם בְּרוּחוֹ, רוּחַ עָז
            </blockquote>
            <figcaption className="mt-1 text-[12px] text-ink-600">שאול טשרניחובסקי · בית ספר איש שלום</figcaption>
          </div>
        </figure>
      </div>
    </main>
  );
}
