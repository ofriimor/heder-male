'use server';
/**
 * Face ID / Touch ID sign-in with passkeys (WebAuthn). The device keeps the private key and
 * unlocks it with the face/finger; the server only stores the public key. No biometric data ever leaves the phone.
 */
import { cookies, headers } from 'next/headers';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import { createAdmin, createClient } from '@/lib/supabase/server';
import { requireStaffer } from '@/lib/auth';

const CHALLENGE_COOKIE = 'mila_wa';
const MAX_AGE = 5 * 60;

async function rp() {
  const h = await headers();
  const host = (h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost').split(',')[0].trim();
  const rpID = host.split(':')[0];
  const proto = rpID === 'localhost' ? 'http' : 'https';
  return { rpID, origin: `${proto}://${host}` };
}

async function saveChallenge(challenge: string, userId: string | null) {
  const admin = createAdmin();
  // housekeeping: challenges are single-use and short-lived
  await admin.from('webauthn_challenges').delete().lt('created_at', new Date(Date.now() - MAX_AGE * 1000).toISOString());
  const { data, error } = await admin.from('webauthn_challenges').insert({ challenge, user_id: userId }).select('id').single();
  if (error) throw new Error('נסו שוב');
  (await cookies()).set(CHALLENGE_COOKIE, data.id, { httpOnly: true, secure: true, sameSite: 'strict', maxAge: MAX_AGE, path: '/' });
}

async function takeChallenge(userId: string | null) {
  const jar = await cookies();
  const id = jar.get(CHALLENGE_COOKIE)?.value;
  jar.delete(CHALLENGE_COOKIE);
  if (!id) return null;
  const admin = createAdmin();
  const { data } = await admin
    .from('webauthn_challenges')
    .delete()
    .eq('id', id)
    .gt('created_at', new Date(Date.now() - MAX_AGE * 1000).toISOString())
    .select('challenge, user_id')
    .maybeSingle();
  if (!data || (userId && data.user_id !== userId)) return null;
  return data.challenge as string;
}

const toB64url = (u: Uint8Array) => Buffer.from(u).toString('base64url');
const fromB64url = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'));

// ---------------- Register (signed-in staff) ----------------
export async function passkeyRegisterOptions() {
  const me = await requireStaffer();
  const { rpID } = await rp();
  const admin = createAdmin();
  const { data: existing } = await admin.from('passkeys').select('credential_id, transports').eq('user_id', me.id);
  const options = await generateRegistrationOptions({
    rpName: 'מל"א',
    rpID,
    userName: me.name || me.email,
    userDisplayName: me.name || me.email,
    userID: new TextEncoder().encode(me.id),
    attestationType: 'none',
    excludeCredentials: (existing ?? []).map((c) => ({ id: c.credential_id, transports: c.transports ?? undefined })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
  });
  await saveChallenge(options.challenge, me.id);
  return options;
}

export async function passkeyRegisterVerify(response: RegistrationResponseJSON, device: string): Promise<{ ok?: true; error?: string }> {
  const me = await requireStaffer();
  const expectedChallenge = await takeChallenge(me.id);
  if (!expectedChallenge) return { error: 'עבר יותר מדי זמן. נסו שוב.' };
  const { rpID, origin } = await rp();
  try {
    const v = await verifyRegistrationResponse({ response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
    if (!v.verified || !v.registrationInfo) return { error: 'לא הצלחנו לאמת. נסו שוב.' };
    const c = v.registrationInfo.credential;
    const { error } = await createAdmin().from('passkeys').insert({
      user_id: me.id,
      credential_id: c.id,
      public_key: toB64url(c.publicKey),
      counter: c.counter,
      transports: c.transports ?? null,
      device: device.slice(0, 60),
    });
    if (error) return { error: 'המכשיר הזה כבר מחובר' };
    return { ok: true };
  } catch {
    return { error: 'לא הצלחנו לאמת. נסו שוב.' };
  }
}

export async function passkeyList() {
  const me = await requireStaffer();
  const { data } = await createAdmin().from('passkeys').select('id, device, created_at, last_used_at').eq('user_id', me.id).order('created_at');
  return data ?? [];
}

export async function passkeyRemove(id: string) {
  const me = await requireStaffer();
  await createAdmin().from('passkeys').delete().eq('id', id).eq('user_id', me.id);
  return { ok: true };
}

// ---------------- Sign in (public) ----------------
export async function passkeyLoginOptions() {
  const { rpID } = await rp();
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required' });
  await saveChallenge(options.challenge, null);
  return options;
}

export async function passkeyLoginVerify(response: AuthenticationResponseJSON): Promise<{ ok?: true; error?: string }> {
  const ip = ((await headers()).get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const admin = createAdmin();
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { count } = await admin.from('login_attempts').select('id', { count: 'exact', head: true }).eq('ip', ip).eq('ok', false).gte('at', since);
  if ((count ?? 0) >= 8) return { error: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.' };

  const expectedChallenge = await takeChallenge(null);
  if (!expectedChallenge) return { error: 'עבר יותר מדי זמן. נסו שוב.' };
  const { data: pk } = await admin.from('passkeys').select('id, user_id, public_key, counter, transports').eq('credential_id', response.id).maybeSingle();
  const fail = async (msg: string) => {
    await admin.from('login_attempts').insert({ ip, ok: false });
    return { error: msg };
  };
  if (!pk) return fail('המכשיר הזה לא מחובר לאף משתמש. היכנסו עם טלפון וסיסמה, ואז הפעילו Face ID בחשבון.');

  const { rpID, origin } = await rp();
  let newCounter = pk.counter;
  try {
    const v = await verifyAuthenticationResponse({
      response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: { id: response.id, publicKey: fromB64url(pk.public_key), counter: Number(pk.counter), transports: pk.transports ?? undefined },
    });
    if (!v.verified) return fail('הזיהוי לא הצליח');
    newCounter = v.authenticationInfo.newCounter;
  } catch {
    return fail('הזיהוי לא הצליח');
  }

  // Exchange the verified passkey for a normal session (one-time token, never sent anywhere).
  const { data: user } = await admin.auth.admin.getUserById(pk.user_id);
  const email = user.user?.email;
  if (!email) return fail('המשתמש לא נמצא');
  const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (linkErr || !link.properties?.hashed_token) return { error: 'נסו שוב' };
  const sb = await createClient();
  const { error } = await sb.auth.verifyOtp({ type: 'email', token_hash: link.properties.hashed_token });
  if (error) return { error: 'נסו שוב' };

  await admin.from('passkeys').update({ counter: newCounter, last_used_at: new Date().toISOString() }).eq('id', pk.id);
  await admin.from('login_attempts').insert({ ip, ok: true });
  return { ok: true };
}
