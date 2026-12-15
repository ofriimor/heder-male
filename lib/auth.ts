import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

export type Role = 'manager' | 'staff' | 'viewer';
export type Staffer = { id: string; email: string; name: string; role: Role; staffId: string | null };

export const getStaffer = cache(async (): Promise<Staffer | null> => {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb.from('profiles').select('full_name, role, staff_id').eq('id', user.id).single();
  if (!data) return null;
  return {
    id: user.id,
    email: user.email ?? '',
    name: data.full_name || user.email || '',
    role: data.role as Role,
    staffId: data.staff_id,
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
  if (s.role !== 'manager') throw new Error('פעולה זו שמורה למנהלת');
  return s;
}
export const canEdit = (r: Role) => r === 'manager' || r === 'staff';
