'use server';
import { revalidatePath } from 'next/cache';
import { createAdmin } from '@/lib/supabase/server';
import { requireManager } from '@/lib/auth';
import { getWorld } from '@/lib/data';
import { parseWorkbook, lessonKey, type ImportPayload } from '@/lib/excel-import';
import { DAYS } from '@/lib/constants';

export type ImportPreview = {
  ok: true;
  counts: { lessons: number; students: number; staff: number; links: number };
  added: string[];
  removed: string[];
  addedCount: number;
  removedCount: number;
  newStudents: string[];
  missingStudents: string[];
  newStaff: string[];
  timetableChanges: number;
  warnings: string[];
};
type Err = { ok?: false; error: string };

async function readFile(f: FormData): Promise<ImportPayload> {
  const file = f.get('file');
  if (!(file instanceof File) || file.size === 0) throw new Error('לא נבחר קובץ');
  if (file.size > 5 * 1024 * 1024) throw new Error('הקובץ גדול מ-5MB');
  if (!/\.xlsx$/i.test(file.name)) throw new Error('צריך קובץ אקסל (‎.xlsx)');
  return parseWorkbook(await file.arrayBuffer());
}

const label = (l: { day: number; hour: number; class: string | null; teacher: string | null; subject: string }) =>
  `יום ${DAYS[l.day]} שעה ${l.hour} · ${l.subject}${l.class ? ` · ${l.class}` : ''}${l.teacher ? ` · ${l.teacher}` : ''}`;

export async function previewImport(_: unknown, f: FormData): Promise<ImportPreview | Err | null> {
  try {
    await requireManager();
    const p = await readFile(f);
    if (!p.lessons.length) throw new Error('לא נמצאו מפגשים בגיליון "כל השיעורים"');
    const w = await getWorld();
    const cur = new Map(w.lessons.map((l) => [lessonKey({ ...l, teacher: l.teacher }), l]));
    const inc = new Map(p.lessons.map((l) => [lessonKey(l), l]));
    const added = [...inc.entries()].filter(([k]) => !cur.has(k)).map(([, l]) => label(l));
    const removed = [...cur.entries()].filter(([k]) => !inc.has(k)).map(([, l]) => label(l));
    const has = (n: string, c: string) => w.students.some((s) => s.name === n && s.class === c);
    const newStudents = p.students.filter((s) => !has(s.name, s.class)).map((s) => `${s.name} (${s.class})`);
    const missingStudents = w.students
      .filter((s) => s.status !== 'inactive' && !p.students.some((x) => x.name === s.name && x.class === s.class))
      .map((s) => `${s.name} (${s.class})`);
    const newStaff = p.staff.filter((n) => !w.staff.some((s) => s.name === n));
    const tt = new Map(w.timetable.map((t) => [`${t.class}|${t.day}|${t.hour}`, `${t.subject}|${t.teacher ?? ''}`]));
    const timetableChanges = p.timetable.filter((t) => tt.get(`${t.class}|${t.day}|${t.hour}`) !== `${t.subject}|${t.teacher ?? ''}`).length;
    return {
      ok: true,
      counts: { lessons: p.lessons.length, students: p.students.length, staff: p.staff.length, links: p.lessons.reduce((a, l) => a + l.students.length, 0) },
      added: added.slice(0, 12),
      removed: removed.slice(0, 12),
      addedCount: added.length,
      removedCount: removed.length,
      newStudents,
      missingStudents,
      newStaff,
      timetableChanges,
      warnings: p.warnings,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה בקריאת הקובץ' };
  }
}

export async function applyImport(f: FormData): Promise<{ ok: true; result: Record<string, number> } | Err> {
  try {
    const me = await requireManager();
    const p = await readFile(f);
    const { warnings: _w, ...payload } = p;
    void _w;
    const { data, error } = await createAdmin().rpc('import_schedule', { p: payload, actor: me.id });
    if (error) {
      if (/function .*import_schedule|Could not find the function/i.test(error.message)) {
        throw new Error('הייבוא עוד לא הופעל במסד הנתונים. צריך להריץ פעם אחת את supabase/import_schedule.sql.');
      }
      throw new Error(error.message);
    }
    revalidatePath('/', 'layout');
    return { ok: true, result: data as Record<string, number> };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}
