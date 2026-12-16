'use server';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { STUDENT_COOKIE } from '@/lib/student-session';
import { loginEmail } from '@/lib/accounts';

export async function staffLogin(_: unknown, form: FormData) {
  const email = loginEmail(String(form.get('email') ?? ''));
  const password = String(form.get('password') ?? '');
  if (!email || !password) return { error: 'יש למלא מספר טלפון וסיסמה' };
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: 'הפרטים לא נכונים' };
  redirect('/');
}

export async function logout() {
  const sb = await createClient();
  await sb.auth.signOut();
  (await cookies()).delete(STUDENT_COOKIE);
  redirect('/login');
}
