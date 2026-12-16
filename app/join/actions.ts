'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createAdmin, createClient } from '@/lib/supabase/server';
import { hashInvite, normalizePhone, phoneEmail } from '@/lib/accounts';

const MAX_FAILS = 8; // per IP per 15 minutes

async function ipOf() {
  return ((await headers()).get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
}
async function tooMany(ip: string) {
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await createAdmin().from('login_attempts').select('id', { count: 'exact', head: true }).eq('ip', ip).eq('ok', false).gte('at', since);
  return (count ?? 0) >= MAX_FAILS;
}
async function findInvite(code: string) {
  const { data } = await createAdmin()
    .from('invites')
    .select('id, role')
    .eq('code_hash', hashInvite(code))
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  return data;
}

export type JoinState = { error?: string; step?: 'details'; code?: string; role?: string; names?: { id: string; name: string }[] } | null;

/** Step 1: check the code, then offer the list of staff names that don't have an account yet. */
async function checkCode(_: JoinState, f: FormData): Promise<JoinState> {
  const code = String(f.get('code') ?? '').replace(/\D/g, '');
  const ip = await ipOf();
  if (await tooMany(ip)) return { error: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.' };
  const inv = code.length === 8 ? await findInvite(code) : null;
  await createAdmin().from('login_attempts').insert({ ip, ok: !!inv });
  if (!inv) return { error: 'הקוד לא נכון, כבר שומש או שפג תוקפו' };
  const admin = createAdmin();
  const [{ data: staff }, { data: linked }] = await Promise.all([
    admin.from('staff').select('id, name').order('name'),
    admin.from('profiles').select('staff_id').not('staff_id', 'is', null),
  ]);
  const taken = new Set((linked ?? []).map((x) => x.staff_id));
  return { step: 'details', code, role: inv.role, names: (staff ?? []).filter((s) => !taken.has(s.id)) };
}

/** Step 2: create the account (phone + own password), use up the code, sign in. */
async function finishJoin(prev: JoinState, f: FormData): Promise<JoinState> {
  const code = String(f.get('code') ?? '').replace(/\D/g, '');
  const staffId = String(f.get('staff_id') ?? '');
  const typedName = String(f.get('full_name') ?? '').trim();
  const phone = normalizePhone(String(f.get('phone') ?? ''));
  const password = String(f.get('password') ?? '');
  const keep = { ...prev, step: 'details' as const, code };

  if (!phone) return { ...keep, error: 'מספר הטלפון לא תקין' };
  if (password.length < 8) return { ...keep, error: 'הסיסמה צריכה להיות באורך 8 תווים לפחות' };

  const admin = createAdmin();
  let name = typedName;
  if (staffId) {
    const { data: s } = await admin.from('staff').select('name').eq('id', staffId).maybeSingle();
    if (!s) return { ...keep, error: 'בחרו שם מהרשימה' };
    name = s.name;
  }
  if (!name) return { ...keep, error: 'בחרו את השם שלך או כתבו אותו' };

  // Use the code up first (atomically), so it can never create two accounts.
  const { data: inv } = await admin
    .from('invites')
    .update({ used_at: new Date().toISOString() })
    .eq('code_hash', hashInvite(code))
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .select('id, role')
    .maybeSingle();
  if (!inv) return { error: 'הקוד כבר שומש או שפג תוקפו' };

  const { data: created, error } = await admin.auth.admin.createUser({
    email: phoneEmail(phone),
    password,
    email_confirm: true,
    user_metadata: { full_name: name, role: inv.role, staff_id: staffId, must_change_password: false },
  });
  if (error || !created.user) {
    await admin.from('invites').update({ used_at: null }).eq('id', inv.id);
    return { ...keep, error: /already/.test(error?.message ?? '') ? 'כבר יש משתמש עם מספר הטלפון הזה. אפשר פשוט להיכנס.' : 'לא הצלחנו ליצור את המשתמש. נסו שוב.' };
  }
  await admin.from('invites').update({ used_by: created.user.id }).eq('id', inv.id);

  const sb = await createClient();
  await sb.auth.signInWithPassword({ email: phoneEmail(phone), password });
  redirect('/');
}

/** One action for both steps, so the second step keeps what the first one found. */
export async function join(prev: JoinState, f: FormData): Promise<JoinState> {
  return f.get('step') === 'details' ? finishJoin(prev, f) : checkCode(prev, f);
}
