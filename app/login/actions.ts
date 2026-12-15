'use server';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { STUDENT_COOKIE } from '@/lib/student-session';

export async function staffLogin(_: unknown, form: FormData) {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!email || !password) return { error: 'יש למלא אימייל וסיסמה' };
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: 'אימייל או סיסמה שגויים' };
  redirect('/');
}

export async function logout() {
  const sb = await createClient();
  await sb.auth.signOut();
  (await cookies()).delete(STUDENT_COOKIE);
  redirect('/login');
}
