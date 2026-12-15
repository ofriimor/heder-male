'use server';
import { timingSafeEqual } from 'crypto';
import { createAdmin } from '@/lib/supabase/server';

/** Creates the first manager account. Works only while no manager exists, and only with SETUP_CODE. */
export async function createFirstManager(_: unknown, f: FormData) {
  const code = String(f.get('code') ?? '');
  const expected = process.env.SETUP_CODE ?? '';
  const ok = expected.length >= 8 && code.length === expected.length && timingSafeEqual(Buffer.from(code), Buffer.from(expected));
  if (!ok) return { error: 'קוד ההקמה שגוי' };

  const admin = createAdmin();
  const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'manager');
  if ((count ?? 0) > 0) return { error: 'כבר קיימת מנהלת. ההקמה סגורה.' };

  const email = String(f.get('email') ?? '').trim();
  const password = String(f.get('password') ?? '');
  const full_name = String(f.get('full_name') ?? '').trim();
  if (!email || password.length < 8 || !full_name) return { error: 'יש למלא שם, אימייל וסיסמה של 8 תווים לפחות' };

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name, role: 'manager' },
  });
  if (error) return { error: error.message };
  return { ok: true };
}
