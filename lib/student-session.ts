import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { createHmac } from 'crypto';
import { cookies } from 'next/headers';

export const STUDENT_COOKIE = 'mila_student';

const secret = () => {
  const s = process.env.STUDENT_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('STUDENT_SESSION_SECRET missing or too short');
  return new TextEncoder().encode(s);
};

/** Deterministic keyed hash of a student code, so we can look it up without storing the code. */
export function hashStudentCode(code: string) {
  const pepper = process.env.STUDENT_CODE_PEPPER;
  if (!pepper || pepper.length < 16) throw new Error('STUDENT_CODE_PEPPER missing or too short');
  return createHmac('sha256', pepper).update(code.trim()).digest('hex');
}

/** `v` is a short fingerprint of the student's current code hash: resetting the code ends old sessions. */
export async function signStudentSession(studentId: string, codeHash: string) {
  return new SignJWT({ sid: studentId, v: codeHash.slice(0, 16) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret());
}

export async function readStudentSession(): Promise<{ sid: string; v: string } | null> {
  const token = (await cookies()).get(STUDENT_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    return typeof payload.sid === 'string' && typeof payload.v === 'string' ? { sid: payload.sid, v: payload.v } : null;
  } catch {
    return null;
  }
}
