'use client';
import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { changeOwnPassword, type Result } from '@/app/(app)/actions';

export default function PasswordForm() {
  const [state, action, pending] = useActionState<Result, FormData>(changeOwnPassword, null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.replace('/');
  }, [state, router]);
  return (
    <form action={action} className="space-y-4">
      <div><label className="label">סיסמה חדשה (10 תווים לפחות)</label><input name="password" type="password" dir="ltr" autoComplete="new-password" minLength={10} required className="input" /></div>
      <div><label className="label">שוב, לאימות</label><input name="confirm" type="password" dir="ltr" autoComplete="new-password" minLength={10} required className="input" /></div>
      {state?.error && <p className="text-[14px] text-[#b4372f]">{state.error}</p>}
      <button disabled={pending} className="btn-primary h-11 w-full">{pending ? 'שומר…' : 'שמירת הסיסמה'}</button>
    </form>
  );
}
