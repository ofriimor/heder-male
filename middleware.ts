import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_URL, SUPABASE_ANON, DB_READY } from './lib/env';

const PUBLIC = ['/login', '/setup', '/api/student-login', '/manifest.webmanifest'];

export async function middleware(req: NextRequest) {
  if (!DB_READY) {
    return new NextResponse(
      '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>מל"א</title><body style="font-family:system-ui;background:#f5f9fa;color:#12354e;display:grid;place-items:center;min-height:100vh;margin:0"><div><h1 style="margin:0 0 8px">מל"א</h1><p>האתר בהקמה — מסד הנתונים עוד לא חובר.</p></div>',
      { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } },
    );
  }
  let res = NextResponse.next({ request: req });
  const path = req.nextUrl.pathname;

  const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const {
    data: { user },
  } = await sb.auth.getUser();

  if (PUBLIC.some((p) => path.startsWith(p))) return res;

  const isStudent = req.cookies.has('mila_student');
  if (path.startsWith('/me') || path.startsWith('/api/student')) {
    if (!isStudent && !user) return NextResponse.redirect(new URL('/login', req.url));
    return res;
  }
  if (!user) {
    return NextResponse.redirect(new URL(isStudent ? '/me' : '/login', req.url));
  }
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon|apple-touch-icon|icon-|og\\.png).*)'],
};
