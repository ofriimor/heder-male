import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_URL, SUPABASE_ANON, DB_READY } from './lib/env';

const PUBLIC = ['/login', '/join', '/logout-student', '/setup', '/api/student-login', '/api/cron', '/manifest.webmanifest'];

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set('x-pathname', path);
  const next = () => NextResponse.next({ request: { headers: reqHeaders } });

  // Local visual-QA mode (never on Vercel).
  if (process.env.DEMO_DATA === '1' && !process.env.VERCEL) return next();

  if (!DB_READY) {
    return new NextResponse(
      '<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>מל"א</title><body style="font-family:system-ui;background:#f5f9fa;color:#12354e;display:grid;place-items:center;min-height:100vh;margin:0"><div><h1 style="margin:0 0 8px">מל"א</h1><p>האתר בהקמה — מסד הנתונים עוד לא חובר.</p></div>',
      { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } },
    );
  }

  let res = next();
  const sb = createServerClient(SUPABASE_URL, SUPABASE_ANON, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        reqHeaders.set('cookie', req.cookies.toString());
        res = next();
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });

  // getClaims verifies the JWT locally when the project uses asymmetric signing keys,
  // and refreshes the session cookie when needed.
  const { data } = await sb.auth.getClaims();
  const signedIn = !!data?.claims?.sub;

  if (PUBLIC.some((p) => path.startsWith(p))) return res;

  const isStudent = req.cookies.has('mila_student');
  if (path.startsWith('/me') || path.startsWith('/api/student')) {
    if (!isStudent && !signedIn) return NextResponse.redirect(new URL('/login', req.url));
    return res;
  }
  if (!signedIn) return NextResponse.redirect(new URL(isStudent ? '/me' : '/login', req.url));
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon|apple-touch-icon|icon-|brand/|og\\.png).*)'],
};
