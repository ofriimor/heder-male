import { NextResponse, type NextRequest } from 'next/server';
import { STUDENT_COOKIE } from '@/lib/student-session';

/** Clears a stale student session (student removed or code reset) and returns to the login page. */
export async function GET(req: NextRequest) {
  const res = NextResponse.redirect(new URL('/login', req.url));
  res.cookies.delete(STUDENT_COOKIE);
  return res;
}
