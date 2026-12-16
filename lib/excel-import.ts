import 'server-only';
import ExcelJS from 'exceljs';

/**
 * Parses the room's Excel workbook ("חדר מלא - מערכות.xlsx") into a normalized payload.
 * Expected sheets: "כל השיעורים" (one row per class-lesson), "מערכת תלמידים",
 * and optional "מערכת <class>" sheets with the regular class timetable.
 */
const DAYS: Record<string, number> = { ראשון: 1, שני: 2, שלישי: 3, רביעי: 4, חמישי: 5, שישי: 6 };
const DAY_COLS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];

export type ImportLesson = {
  day: number;
  hour: number;
  class: string | null;
  teacher: string | null;
  co: string | null;
  subject: string;
  replaces: string | null;
  from_room: string | null;
  status: 'active' | 'attention' | 'released';
  note: string | null;
  needs_check: boolean;
  students: { name: string; class: string }[];
};
export type ImportPayload = {
  staff: string[];
  students: { name: string; class: string }[];
  lessons: ImportLesson[];
  timetable: { class: string; day: number; hour: number; subject: string; teacher: string | null }[];
  warnings: string[];
};

const txt = (v: ExcelJS.CellValue): string | null => {
  if (v == null) return null;
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((r) => r.text).join('').trim() || null;
    if ('text' in v) return String(v.text).trim() || null;
    if ('result' in v) return v.result == null ? null : String(v.result).trim() || null;
    return null;
  }
  const s = String(v).trim();
  return s && s !== '-' ? s : null;
};
const classesOf = (c: string | null) => new Set((c ?? '').match(/[א-ת]\d+/g) ?? []);

export async function parseWorkbook(buf: ArrayBuffer): Promise<ImportPayload> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const warnings: string[] = [];
  const sheet = (name: string) => wb.worksheets.find((w) => w.name.trim() === name);

  const rows = (ws: ExcelJS.Worksheet, from: number) => {
    const out: (string | null)[][] = [];
    ws.eachRow({ includeEmpty: false }, (row, n) => {
      if (n < from) return;
      const vals: (string | null)[] = [];
      for (let c = 1; c <= Math.max(ws.columnCount, 14); c++) vals.push(txt(row.getCell(c).value));
      out.push(vals);
    });
    return out;
  };

  // The old app's full backup ("גיבוי מלא …xlsx") has its own layout
  if (sheet('שיבוצים חדר מלא')) return parseBackup(sheet, rows, warnings);

  const all = sheet('כל השיעורים');
  if (!all) throw new Error('הקובץ לא נראה כמו קובץ המערכות של החדר או גיבוי מלא של האפליקציה');

  // ---- lessons
  const lessons: ImportLesson[] = [];
  for (const r of rows(all, 2)) {
    const [day, hour, cls, teacher, co, subject, replaces, fromRoom, only, status, note, check] = r;
    if (!day || !DAYS[day]) continue;
    const h = Number(hour);
    if (!Number.isInteger(h) || h < 0 || h > 9) {
      warnings.push(`שורה עם שעה לא תקינה (${day}, ${hour}) דולגה`);
      continue;
    }
    if (subject?.includes('ישיבת צוות')) continue;
    const st = status ?? '';
    const s: ImportLesson['status'] = /משוחרר/.test(st) ? 'released' : /אין מענה/.test(st) ? 'attention' : 'active';
    lessons.push({
      day: DAYS[day],
      hour: h,
      class: cls,
      teacher: teacher && teacher !== 'כל הצוות' ? teacher : null,
      co,
      subject: subject ?? (s === 'released' ? 'משוחררים' : s === 'attention' ? 'אין מענה' : 'מל"א'),
      replaces,
      from_room: fromRoom,
      status: s,
      note,
      needs_check: !!check || /לבדוק|לבדיקה/.test(note ?? '') || s === 'attention',
      students: [],
      ...(only ? { _only: only } : {}),
    } as ImportLesson);
  }

  // ---- students + their room schedule
  const students: { name: string; class: string }[] = [];
  const st = sheet('מערכת תלמידים');
  if (!st) warnings.push('לא נמצא גיליון "מערכת תלמידים" — התלמידים לא יעודכנו');
  else {
    const seen = new Set<string>();
    for (const r of rows(st, 2)) {
      const [name, cls] = r;
      if (!name || !cls || seen.has(name + '|' + cls)) continue;
      seen.add(name + '|' + cls);
      students.push({ name, class: cls });
      DAY_COLS.forEach((dn, i) => {
        for (const line of (r[2 + i] ?? '').split('\n')) {
          const m = line.trim().match(/^שעה\s*(\d+):\s*(.+)$/);
          if (!m) continue;
          const day = DAYS[dn];
          const hour = Number(m[1]);
          const subj = m[2].split(/\s*\(/)[0].trim();
          const cands = lessons.filter(
            (l) =>
              l.day === day &&
              l.hour === hour &&
              l.status === 'active' &&
              (classesOf(l.class).has(cls) || !l.class) &&
              (!(l as ImportLesson & { _only?: string })._only || (l as ImportLesson & { _only?: string })._only!.includes(name)),
          );
          const pick = cands.find((l) => l.subject.split(' (')[0] === subj) ?? cands[0];
          if (pick) {
            if (!pick.students.some((s) => s.name === name && s.class === cls)) pick.students.push({ name, class: cls });
          } else warnings.push(`לא נמצא מפגש ל${name} (${cls}) ביום ${dn} שעה ${hour}`);
        }
      });
    }
  }
  for (const l of lessons) delete (l as ImportLesson & { _only?: string })._only;

  // ---- staff
  const staff = [...new Set(lessons.flatMap((l) => [l.teacher, l.co]).filter((x): x is string => !!x))];

  // ---- class timetables
  const timetable: ImportPayload['timetable'] = [];
  for (const ws of wb.worksheets) {
    const name = ws.name.trim();
    if (!name.startsWith('מערכת ') || ['מערכת שבועית כללית', 'מערכת מורים', 'מערכת תלמידים'].includes(name)) continue;
    const cls = name.replace('מערכת ', '').trim();
    if (/\s/.test(cls)) continue;
    for (const r of rows(ws, 3)) {
      const hour = Number(r[0]);
      if (!Number.isInteger(hour) || hour < 0 || hour > 9) continue;
      DAY_COLS.forEach((dn, i) => {
        const parts = (r[2 + i] ?? '').split('\n').map((p) => p.trim()).filter((p) => p && !p.startsWith('מל"א'));
        if (!parts.length) return;
        const subjects: string[] = [];
        const teachers: string[] = [];
        for (const p of parts) {
          const m = p.match(/^(.+?)\s*\((.+)\)\s*$/);
          subjects.push(m ? m[1] : p);
          if (m) teachers.push(m[2]);
        }
        timetable.push({ class: cls, day: DAYS[dn], hour, subject: subjects.join(' / '), teacher: teachers.join(' · ') || null });
      });
    }
  }

  return { staff, students, lessons, timetable, warnings: [...new Set(warnings)].slice(0, 30) };
}

type SheetFn = (name: string) => ExcelJS.Worksheet | undefined;
type RowsFn = (ws: ExcelJS.Worksheet, from: number) => (string | null)[][];

/** Backup layout: "שיבוצים חדר מלא", "תלמידים", "תצוגה - מערכת תלמידים", "מערכות כיתות". */
function parseBackup(sheet: SheetFn, rows: RowsFn, warnings: string[]): ImportPayload {
  type L = ImportLesson & { _only?: string | null };
  const lessons: L[] = [];
  for (const r of rows(sheet('שיבוצים חדר מלא')!, 2)) {
    const [id, day, , hour, cls, teacher, co, subject, replaces, fromRoom, status, note, check, only] = r;
    const d = Number(day);
    const h = Number(hour);
    if (!id || !Number.isInteger(d) || d < 1 || d > 6 || !Number.isInteger(h) || h < 0 || h > 9) continue;
    if (subject?.includes('ישיבת צוות')) continue;
    const st = status ?? '';
    const s: ImportLesson['status'] = /משוחרר/.test(st) ? 'released' : /אין מענה/.test(st) ? 'attention' : 'active';
    lessons.push({
      day: d,
      hour: h,
      class: cls,
      teacher: teacher && teacher !== 'כל הצוות' ? teacher : null,
      co,
      subject: subject ?? (s === 'released' ? 'משוחררים' : s === 'attention' ? 'אין מענה' : 'מל"א'),
      replaces,
      from_room: fromRoom,
      status: s,
      note,
      needs_check: !!check || /לבדוק|לבדיקה/.test(note ?? '') || s === 'attention',
      students: [],
      _only: only,
    });
  }
  if (!lessons.length) throw new Error('לא נמצאו מפגשים בגיליון "שיבוצים חדר מלא"');

  const students: { name: string; class: string }[] = [];
  const seen = new Set<string>();
  const st = sheet('תלמידים');
  if (st)
    for (const r of rows(st, 2)) {
      const [, name, cls, status] = r;
      if (!name || /הוסר|עזב/.test(status ?? '')) continue;
      const c = cls ?? 'לא צוין';
      if (seen.has(name + '|' + c)) continue;
      seen.add(name + '|' + c);
      students.push({ name, class: c });
    }

  const view = sheet('תצוגה - מערכת תלמידים');
  if (view)
    for (const r of rows(view, 2)) {
      const [name, cls] = r;
      if (!name || !cls || !seen.has(name + '|' + cls)) continue;
      DAY_COLS.forEach((dn, i) => {
        for (const line of (r[2 + i] ?? '').split('\n')) {
          const m = line.trim().match(/^שעה\s*(\d+):\s*(.+?)(?:\s*\((.+)\))?\s*$/);
          if (!m) continue;
          const day = DAYS[dn];
          const hour = Number(m[1]);
          const subj = m[2].trim();
          const who = m[3] ?? '';
          const cands = lessons.filter(
            (l) => l.day === day && l.hour === hour && l.status === 'active' && (classesOf(l.class).has(cls) || !l.class) && (!l._only || l._only.includes(name)),
          );
          const same = cands.filter((l) => l.subject.split(' (')[0] === subj);
          const pick = same.find((l) => !who || (l.teacher ?? '') && who.includes(l.teacher ?? '')) ?? same[0] ?? cands[0];
          if (pick) {
            if (!pick.students.some((s) => s.name === name && s.class === cls)) pick.students.push({ name, class: cls });
          } else warnings.push(`לא נמצא מפגש ל${name} (${cls}) ביום ${dn} שעה ${hour}`);
        }
      });
    }
  for (const l of lessons) delete l._only;

  const slots = new Map<string, { class: string; day: number; hour: number; subjects: string[]; teachers: string[] }>();
  const tt = sheet('מערכות כיתות');
  if (tt)
    for (const r of rows(tt, 2)) {
      const cls = r[1];
      const day = Number(r[2]);
      const hour = Number(r[4]);
      const subject = r[5];
      const teacher = r[6];
      if (!cls || !subject || !Number.isInteger(day) || !Number.isInteger(hour)) continue;
      const k = `${cls}|${day}|${hour}`;
      const e = slots.get(k) ?? { class: cls, day, hour, subjects: [], teachers: [] };
      if (!e.subjects.includes(subject)) e.subjects.push(subject);
      if (teacher && !e.teachers.includes(teacher)) e.teachers.push(teacher);
      slots.set(k, e);
    }
  const timetable = [...slots.values()].map((e) => ({ class: e.class, day: e.day, hour: e.hour, subject: e.subjects.join(' / '), teacher: e.teachers.join(' · ') || null }));

  const staff = [...new Set(lessons.flatMap((l) => [l.teacher, l.co]).filter((x): x is string => !!x))];
  return { staff, students, lessons, timetable, warnings: [...new Set(warnings)].slice(0, 30) };
}

export const lessonKey = (l: { day: number; hour: number; class: string | null; teacher: string | null; subject: string }) =>
  [l.day, l.hour, l.class ?? '', l.teacher ?? '', l.subject].join('|');
