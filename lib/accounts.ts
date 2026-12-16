import 'server-only';
import { createHmac, randomInt } from 'crypto';

/** Staff who sign up with an invite log in with their phone number; behind the scenes it is a private address. */
export const PHONE_DOMAIN = 'staff.heder-male.app';

export function normalizePhone(raw: string) {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('972')) d = '0' + d.slice(3);
  return /^0\d{8,9}$/.test(d) ? d : null;
}
export const phoneEmail = (phone: string) => `${phone}@${PHONE_DOMAIN}`;
/** What the person typed on the login screen → the address the account uses. */
export function loginEmail(input: string) {
  const t = input.trim().toLowerCase();
  if (t.includes('@')) return t;
  const p = normalizePhone(t);
  return p ? phoneEmail(p) : null;
}

/** 8 digits, easy to type on any phone keyboard. Stored only as a keyed hash. */
export function newInviteCode() {
  return Array.from({ length: 8 }, () => randomInt(0, 10)).join('');
}
export function hashInvite(code: string) {
  const pepper = process.env.STUDENT_CODE_PEPPER;
  if (!pepper || pepper.length < 16) throw new Error('pepper missing');
  return createHmac('sha256', pepper).update('invite:' + code.replace(/\D/g, '')).digest('hex');
}
