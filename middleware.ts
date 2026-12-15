import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC = ['/login', '/setup', '/api/student-login', '/manifest.webmanifest'];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const path = req.nextUrl.pathname;

  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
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
