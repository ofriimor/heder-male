'use client';
import { useActionState } from 'react';
import Link from 'next/link';
import { Lockup } from '@/components/Logo';
import { createFirstManager } from './actions';

export default function SetupPage() {
  const [state, action, pending] = useActionState(createFirstManager, null);
  return (
    <main className="grid min-h-screen place-items-center bg-white px-6 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-10"><Lockup width={260} /></div>
        <h1 className="mb-2">הקמה ראשונה</h1>
        <p className="mb-8 text-[15px] text-ink-500">יצירת חשבון המנהלת. העמוד נסגר אחרי שנוצרה מנהלת אחת.</p>
        {state?.ok ? (
          <div className="space-y-4">
            <p className="border-r-[3px] border-teal-500 bg-teal-50 px-4 py-3">החשבון נוצר.</p>
            <Link href="/login" className="btn-primary w-full">לכניסה</Link>
          </div>
        ) : (
          <form action={action} className="space-y-4">
            <div><label className="label">קוד הקמה</label><input name="code" dir="ltr" required className="input" /></div>
            <div><label className="label">שם מלא</label><input name="full_name" required className="input" /></div>
            <div><label className="label">אימייל</label><input name="email" type="email" dir="ltr" required className="input" /></div>
            <div><label className="label">סיסמה (8 תווים לפחות)</label><input name="password" type="password" dir="ltr" minLength={8} required className="input" /></div>
            {state?.error && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
            <button disabled={pending} className="btn-primary h-11 w-full">{pending ? 'יוצרים…' : 'יצירת החשבון'}</button>
          </form>
        )}
      </div>
    </main>
  );
}
