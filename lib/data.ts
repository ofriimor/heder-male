import 'server-only';
import { createClient } from './supabase/server';

export type Staff = {
  id: string;
  name: string;
  role_title: string | null;
  phone: string | null;
  is_lead: boolean;
  mila_hours: number;
  individual_hours: number;
  sort: number;
  active: boolean;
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
  teacher?: string | null;
  co_teacher?: string | null;
  student_ids: string[];
};
export type TimetableRow = {
  id: string;
  class: string;
  day: number;
  hour: number;
  subject: string;
  teacher: string | null;
  room: string | null;
};
export type SlotOff = { id: string; scope: string; ref: string; day: number; hour: number };

export const STUDENT_COLS =
  'id, name, class, status, schedule_type, schedule_note, personal_goal, note, questionnaire_done';

export async function getStaff(): Promise<Staff[]> {
  const sb = await createClient();
  const { data } = await sb.from('staff').select('*').order('sort').order('name');
  return (data ?? []) as Staff[];
}

export async function getStudents(): Promise<Student[]> {
  const sb = await createClient();
  const { data } = await sb.from('students').select(STUDENT_COLS).order('class').order('name');
  return (data ?? []) as Student[];
}

export async function getLessons(): Promise<Lesson[]> {
  const sb = await createClient();
  const [{ data: lessons }, { data: links }, staff] = await Promise.all([
    sb.from('lessons').select('*').order('day').order('hour'),
    sb.from('lesson_students').select('lesson_id, student_id'),
    getStaff(),
  ]);
  const byId = new Map(staff.map((s) => [s.id, s.name]));
  const studentsOf = new Map<string, string[]>();
  for (const l of links ?? []) {
    const arr = studentsOf.get(l.lesson_id) ?? [];
    arr.push(l.student_id);
    studentsOf.set(l.lesson_id, arr);
  }
  return (lessons ?? []).map((l) => ({
    ...l,
    teacher: l.teacher_id ? byId.get(l.teacher_id) ?? null : null,
    co_teacher: l.co_teacher_id ? byId.get(l.co_teacher_id) ?? null : null,
    student_ids: studentsOf.get(l.id) ?? [],
  })) as Lesson[];
}

export async function getTimetable(): Promise<TimetableRow[]> {
  const sb = await createClient();
  const { data } = await sb.from('timetable').select('*');
  return (data ?? []) as TimetableRow[];
}

export async function getSlotOff(): Promise<SlotOff[]> {
  const sb = await createClient();
  const { data } = await sb.from('slot_off').select('*');
  return (data ?? []) as SlotOff[];
}

export async function getExceptions(fromISO: string, toISO: string) {
  const sb = await createClient();
  const { data } = await sb
    .from('lesson_exceptions')
    .select('id, lesson_id, date, kind, note')
    .gte('date', fromISO)
    .lte('date', toISO);
  return data ?? [];
}

export const isOff = (off: SlotOff[], scope: string, ref: string, day: number, hour: number) =>
  off.some((o) => o.scope === scope && o.ref === ref && o.day === day && o.hour === hour);
