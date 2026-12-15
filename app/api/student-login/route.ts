import { NextResponse, type NextRequest } from 'next/server';
import { createAdmin } from '@/lib/supabase/server';
import { hashStudentCode, signStudentSession, STUDENT_COOKIE } from '@/lib/student-session';

const MAX_FAILS = 8; // per IP per 15 minutes

export async function POST(req: NextRequest) {
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  const clean = String(code ?? '').replace(/\D/g, '');
  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const admin = createAdmin();

  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await admin
    .from('login_attempts')
    .select('id', { count: 'exact', head: true })
    .eq('ip', ip)
    .eq('ok', false)
    .gte('at', since);
  if ((count ?? 0) >= MAX_FAILS) {
    return NextResponse.json({ error: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.' }, { status: 429 });
  }

  if (clean.length < 4 || clean.length > 8) {
    await admin.from('login_attempts').insert({ ip, ok: false });
    return NextResponse.json({ error: 'הקוד לא נכון' }, { status: 401 });
  }

  const hash = hashStudentCode(clean);
  const { data: student } = await admin.from('students').select('id, status').eq('code_hash', hash).maybeSingle();

  await admin.from('login_attempts').insert({ ip, ok: !!student });
  if (!student || student.status === 'inactive') {
    return NextResponse.json({ error: 'הקוד לא נכון' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(STUDENT_COOKIE, await signStudentSession(student.id, hash), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
