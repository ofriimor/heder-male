import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import { isDemo, demoStaffer } from './demo';

export type Role = 'manager' | 'staff' | 'viewer';
export type Staffer = {
  id: string;
  email: string;
  name: string;
  role: Role;
  staffId: string | null;
  mustChangePassword: boolean;
  /** Own photo URL when the user isn't linked to a teacher */
  photo?: string;
};

/** The signed-in staff member, once per request. */
export const getStaffer = cache(async (): Promise<Staffer | null> => {
  if (isDemo()) return demoStaffer();
  const sb = await createClient();
  const { data: claims } = await sb.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return null;
  const { data } = await sb.from('profiles').select('full_name, role, staff_id, must_change_password, photo_path, photo_v').eq('id', uid).single();
  if (!data) return null;
  return {
    id: uid,
    email: String(claims.claims.email ?? ''),
    name: data.full_name || String(claims.claims.email ?? ''),
    role: data.role as Role,
    staffId: data.staff_id,
    mustChangePassword: !!data.must_change_password,
    photo: data.photo_path ? `/api/photo/u/${uid}?v=${data.photo_v ?? 0}` : undefined,
  };
});

export async function requireStaffer() {
  const s = await getStaffer();
  if (!s) redirect('/login');
  return s;
}
export async function requireEditor() {
  const s = await requireStaffer();
  if (s.role === 'viewer') throw new Error('אין הרשאת עריכה');
  return s;
}
export async function requireManager() {
  const s = await requireStaffer();
  if (s.role !== 'manager') throw new Error('פעולה זו שמורה לאדמין');
  return s;
}
export const canEdit = (r: Role) => r === 'manager' || r === 'staff';
export const isAdmin = (r: Role) => r === 'manager';
