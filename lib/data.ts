import 'server-only';
import { cache } from 'react';
import { createClient, createAdmin } from './supabase/server';
import { isDemo, demoWorld } from './demo';

export type Staff = {
  id: string;
  name: string;
  role_title: string | null;
  phone: string | null;
  subjects: string | null;
  is_lead: boolean;
  sort: number;
  active: boolean;
  kind?: string | null;
  note?: string | null;
  mila_hours?: number | null;
  photo_path?: string | null;
  photo_v?: number | null;
};
export type Student = {
  id: string;
  name: string;
  class: string;
  status: string;
  schedule_type: string;
  schedule_note: string | null;
  personal_goal: string | null;
  note: string | null;
  questionnaire_done: boolean;
};
export type Lesson = {
  id: string;
  day: number;
  hour: number;
  class: string | null;
  subject: string;
  teacher_id: string | null;
  co_teacher_id: string | null;
  replaces: string | null;
  room: string | null;
  status: string;
  note: string | null;
  from_room: string | null;
  needs_check: boolean;
  teacher: string | null;
  co_teacher: string | null;
  student_ids: string[];
};
export type TimetableRow = { id: string; class: string; day: number; hour: number; subject: string; teacher: string | null; room: string | null };
export type SlotOff = { id: string; scope: string; ref: string; day: number; hour: number };
export type ClassInfo = { class: string; homeroom: string | null; room: string | null; note: string | null };
export type World = { staff: Staff[]; students: Student[]; lessons: Lesson[]; timetable: TimetableRow[]; slotOff: SlotOff[]; classInfo?: ClassInfo[] };

export const STUDENT_COLS = 'id, name, class, status, schedule_type, schedule_note, personal_goal, note, questionnaire_done';

/** Everything the schedule-centred screens need, in one round of parallel queries, once per request. */
export const getWorld = cache(async (): Promise<World> => {
  if (isDemo()) return demoWorld();
  const sb = await createClient();
  const [staff, students, lessons, links, timetable, slotOff, classInfo] = await Promise.all([
    sb.from('staff').select('id, name, role_title, phone, subjects, is_lead, sort, active, kind, note, mila_hours, photo_path, photo_v').order('sort').order('name'),
    sb.from('students').select(STUDENT_COLS).order('class').order('name'),
    sb.from('lessons').select('id, day, hour, class, subject, teacher_id, co_teacher_id, replaces, room, status, note, from_room, needs_check').order('day').order('hour'),
    sb.from('lesson_students').select('lesson_id, student_id'),
    sb.from('timetable').select('id, class, day, hour, subject, teacher, room'),
    sb.from('slot_off').select('id, scope, ref, day, hour'),
    sb.from('class_info').select('class, homeroom, room, note'),
  ]);
  const staffRows = (staff.data ?? []) as Staff[];
  const nameOf = new Map(staffRows.map((s) => [s.id, s.name]));
  const studentsOf = new Map<string, string[]>();
  for (const l of links.data ?? []) studentsOf.set(l.lesson_id, [...(studentsOf.get(l.lesson_id) ?? []), l.student_id]);
  return {
    staff: staffRows,
    students: (students.data ?? []) as Student[],
    lessons: (lessons.data ?? []).map((l) => ({
      ...l,
      teacher: l.teacher_id ? nameOf.get(l.teacher_id) ?? null : null,
      co_teacher: l.co_teacher_id ? nameOf.get(l.co_teacher_id) ?? null : null,
      student_ids: studentsOf.get(l.id) ?? [],
    })) as Lesson[],
    timetable: (timetable.data ?? []) as TimetableRow[],
    slotOff: (slotOff.data ?? []) as SlotOff[],
    classInfo: (classInfo.data ?? []) as ClassInfo[],
  };
});

export type Exception = { id: string; lesson_id: string; date: string; kind: string; note: string | null };
export async function getExceptions(fromISO: string, toISO: string): Promise<Exception[]> {
  if (isDemo()) return [];
  const sb = await createClient();
  const { data } = await sb.from('lesson_exceptions').select('id, lesson_id, date, kind, note').gte('date', fromISO).lte('date', toISO);
  return (data ?? []) as Exception[];
}

export type Track = { id: string; date: string; type: string; staff_name: string | null; title: string; notes: string | null; next_step: string | null };
export async function getTrack(studentId: string): Promise<Track[]> {
  if (isDemo()) return [];
  const sb = await createClient();
  const { data } = await sb.from('track').select('id, date, type, staff_name, title, notes, next_step').eq('student_id', studentId).order('date', { ascending: false });
  return (data ?? []) as Track[];
}

export type LogRow = { lesson_id: string; date: string; happened: boolean; reason: string | null; summary: string | null; author_name: string | null };
export async function getLogs(fromISO: string, toISO: string): Promise<LogRow[]> {
  if (isDemo()) return [];
  const sb = await createClient();
  const { data } = await sb.from('lesson_log').select('lesson_id, date, happened, reason, summary, author_name').gte('date', fromISO).lte('date', toISO);
  return (data ?? []) as LogRow[];
}

export type UserRow = { id: string; email: string; full_name: string; role: string; staff_id: string | null; must_change_password: boolean; last_sign_in_at: string | null };
/** Admin only — caller must have checked the role. */
export async function getUsers(): Promise<UserRow[]> {
  if (isDemo()) return [{ id: 'demo', email: 'demo@example.com', full_name: 'דמו', role: 'manager', staff_id: null, must_change_password: false, last_sign_in_at: null }];
  const sb = await createClient();
  const admin = createAdmin();
  const [{ data: profiles }, { data: list }] = await Promise.all([
    sb.from('profiles').select('id, full_name, role, staff_id, must_change_password').order('full_name'),
    admin.auth.admin.listUsers({ perPage: 500 }),
  ]);
  const byId = new Map((list?.users ?? []).map((u) => [u.id, u]));
  return (profiles ?? []).map((p) => ({
    ...p,
    email: byId.get(p.id)?.email ?? '',
    last_sign_in_at: byId.get(p.id)?.last_sign_in_at ?? null,
  })) as UserRow[];
}

export type AuditRow = { id: number; at: string; actor: string | null; tbl: string; op: string; new_row: Record<string, unknown> | null; old_row: Record<string, unknown> | null };
export async function getAudit(limit = 40): Promise<AuditRow[]> {
  if (isDemo()) return [];
  const sb = await createClient();
  // Rows without an actor come from build-time imports — not useful as history.
  const { data } = await sb.from('audit_log').select('id, at, actor, tbl, op, new_row, old_row').not('actor', 'is', null).order('id', { ascending: false }).limit(limit);
  return (data ?? []) as AuditRow[];
}

export const isOff = (off: SlotOff[], scope: string, ref: string, day: number, hour: number) =>
  off.some((o) => o.scope === scope && o.ref === ref && o.day === day && o.hour === hour);

export type InviteRow = { id: string; role: string; created_at: string; expires_at: string };
/** Open (unused, unexpired) invites — admin screen only. */
export async function getInvites(): Promise<InviteRow[]> {
  if (isDemo()) return [];
  const { data } = await createAdmin()
    .from('invites')
    .select('id, role, created_at, expires_at')
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  return (data ?? []) as InviteRow[];
}

/** URL of a staff photo (served privately by the app), or undefined for initials. */
export const photoOf = (s?: Pick<Staff, 'id' | 'photo_path' | 'photo_v'> | null) => (s?.photo_path ? `/api/photo/${s.id}?v=${s.photo_v ?? 0}` : undefined);
