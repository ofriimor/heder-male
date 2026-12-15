#!/usr/bin/env node
/**
 * Import a JSON backup from the OLD app (admin -> גיבוי JSON, format "chadar-mila-backup")
 * into the new Supabase database.
 *
 *   node --env-file=.env.local scripts/import-backup.mjs backup.json            # dry run: shows what it found
 *   node --env-file=.env.local scripts/import-backup.mjs backup.json --write    # actually writes
 *
 * The old field names are not fully known, so every mapping below accepts several
 * spellings. Unknown fields are reported so you can extend the PICK lists.
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const [file, flag] = process.argv.slice(2);
if (!file) {
  console.error('usage: import-backup.mjs <backup.json> [--write]');
  process.exit(1);
}
const WRITE = flag === '--write';
const raw = JSON.parse(readFileSync(file, 'utf8'));
const root = raw.data ?? raw.tables ?? raw.db ?? raw;
const tbl = (...names) => {
  for (const n of names) if (Array.isArray(root[n])) return root[n];
  return [];
};
const pick = (row, ...keys) => {
  for (const k of keys) if (row[k] !== undefined && row[k] !== null && row[k] !== '') return row[k];
  return null;
};
const num = (v) => (v == null || v === '' ? null : Number(v));
const bool = (v) => v === true || v === 1 || v === '1' || v === 'כן' || v === 'yes' || v === 'true' || v === 'done';
const seenKeys = {};
const note = (t, rows) => {
  const ks = new Set();
  rows.forEach((r) => Object.keys(r).forEach((k) => ks.add(k)));
  seenKeys[t] = [...ks];
};

const STATUS = { 'נגרות בלבד': 'woodwork_only', woodwork: 'woodwork_only', inactive: 'inactive', 'לא פעיל': 'inactive' };
const TASK_STATUS = { done: 'done', 'בוצע': 'done', 'בוצעה': 'done', 'בטיפול': 'in_progress', in_progress: 'in_progress' };
const TASK_CAT = { 'רכש': 'purchases', purchases: 'purchases', 'עיצוב': 'design', 'עיצוב החדר': 'design', design: 'design' };

// ---------- read old data ----------
const oStaff = tbl('staff', 'teachers', 'leads');
const oStudents = tbl('students');
const oLessons = tbl('lessons');
const oTimetable = tbl('timetable');
const oTrack = tbl('track');
const oTasks = tbl('tasks');
const oPlatforms = tbl('platforms');
const oDocs = tbl('documents', 'docs');
for (const [k, v] of Object.entries({ staff: oStaff, students: oStudents, lessons: oLessons, timetable: oTimetable, track: oTrack, tasks: oTasks, platforms: oPlatforms, documents: oDocs })) note(k, v);

// Teachers: from staff table + any names mentioned in lessons
const teacherNames = new Set(oStaff.map((s) => pick(s, 'name', 'שם')).filter(Boolean));
for (const l of oLessons) {
  for (const k of ['teacher', 'co', 'coteacher', 'co_teacher', 'teacher2']) {
    const v = pick(l, k);
    if (v) String(v).split(/[,+]/).map((x) => x.trim()).filter(Boolean).forEach((x) => teacherNames.add(x));
  }
}

console.log('Found in backup:');
console.table(Object.fromEntries(Object.entries({ staff: oStaff, students: oStudents, lessons: oLessons, timetable: oTimetable, track: oTrack, tasks: oTasks, platforms: oPlatforms, documents: oDocs }).map(([k, v]) => [k, v.length])));
console.log('Teachers detected:', teacherNames.size);
console.log('Field names seen (extend the mappings if something important is missing):');
for (const [k, v] of Object.entries(seenKeys)) if (v.length) console.log(`  ${k}: ${v.join(', ')}`);
console.log('\nNote: files (materials, gallery) are not inside the JSON — re-upload them in the new app.');

if (!WRITE) {
  console.log('\nDry run only. Re-run with --write to import.');
  process.exit(0);
}

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (r, what) => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};

// staff
const staffRows = [...teacherNames].map((name, i) => {
  const o = oStaff.find((s) => pick(s, 'name', 'שם') === name) ?? {};
  return {
    name,
    phone: pick(o, 'phone', 'טלפון'),
    role_title: pick(o, 'role', 'title', 'תפקיד'),
    is_lead: bool(pick(o, 'lead', 'is_lead', 'leading')) || num(pick(o, 'mila', 'mila_hours')) > 0,
    mila_hours: num(pick(o, 'mila', 'mila_hours', 'מלא')) ?? 0,
    individual_hours: num(pick(o, 'individual', 'prati', 'individual_hours', 'פרטני')) ?? 0,
    sort: i,
  };
});
const staff = must(await db.from('staff').upsert(staffRows, { onConflict: 'name' }).select('id, name'), 'staff');
const staffId = new Map(staff.map((s) => [s.name, s.id]));

// students
const studentRows = oStudents.map((s) => ({
  name: pick(s, 'name', 'שם'),
  class: pick(s, 'class', 'cls', 'כיתה') ?? '?',
  status: STATUS[pick(s, 'status')] ?? 'active',
  schedule_type: /אישי|personal/.test(String(pick(s, 'schedule', 'scheduleType', 'schedule_type', 'type') ?? '')) ? 'personal' : 'regular',
  schedule_note: pick(s, 'scheduleNote', 'schedule_note'),
  personal_goal: pick(s, 'goal', 'personal_goal', 'personalGoal', 'מטרה'),
  note: pick(s, 'note', 'notes', 'הערה'),
  questionnaire_done: bool(pick(s, 'q', 'questionnaire', 'questionnaire_done', 'quest')),
})).filter((s) => s.name);
const students = must(await db.from('students').insert(studentRows).select('id, name, class'), 'students');
const studentId = new Map(students.map((s) => [s.name, s.id]));

// timetable
if (oTimetable.length) {
  const rows = oTimetable.map((t) => ({
    class: pick(t, 'class', 'cls'),
    day: num(pick(t, 'day', 'd')),
    hour: num(pick(t, 'hour', 'h')),
    subject: pick(t, 'subject', 'sub'),
    teacher: pick(t, 'teacher'),
    room: pick(t, 'room'),
  })).filter((r) => r.class && r.day && r.hour != null && r.subject);
  must(await db.from('timetable').upsert(rows, { onConflict: 'class,day,hour' }), 'timetable');
}

// lessons + students
for (const l of oLessons) {
  const teachers = String(pick(l, 'teacher') ?? '').split(/[,+]/).map((x) => x.trim()).filter(Boolean);
  const co = pick(l, 'co', 'coteacher', 'co_teacher', 'teacher2') ?? teachers[1] ?? null;
  const st = String(pick(l, 'status') ?? '');
  const row = {
    day: num(pick(l, 'day', 'd')),
    hour: num(pick(l, 'hour', 'h')),
    class: pick(l, 'class', 'cls'),
    subject: pick(l, 'subject', 'sub') ?? 'מל"א',
    teacher_id: staffId.get(teachers[0]) ?? null,
    co_teacher_id: co ? staffId.get(String(co).trim()) ?? null : null,
    replaces: pick(l, 'replaces', 'out', 'from'),
    room: pick(l, 'room') ?? 'חדר מל"א',
    status: /בוטל|cancel/.test(st) ? 'cancelled' : bool(pick(l, 'check', 'flag')) ? 'attention' : 'active',
    note: pick(l, 'note', 'notes'),
  };
  if (!row.day || row.hour == null) continue;
  const [created] = must(await db.from('lessons').insert(row).select('id'), 'lesson');
  const names = pick(l, 'students', 'kids');
  const list = Array.isArray(names) ? names : String(names ?? '').split(/[,\n]/);
  const links = list.map((n) => studentId.get(String(n).trim())).filter(Boolean).map((sid) => ({ lesson_id: created.id, student_id: sid }));
  if (links.length) must(await db.from('lesson_students').insert(links), 'lesson_students');
}

// track
const trackRows = oTrack.map((t) => ({
  student_id: studentId.get(pick(t, 'student', 'name', 'studentName')),
  date: pick(t, 'date') ?? new Date().toISOString().slice(0, 10),
  type: pick(t, 'type') ?? 'שיחה',
  staff_name: pick(t, 'staff', 'by'),
  title: pick(t, 'title') ?? 'תיעוד',
  notes: pick(t, 'notes', 'note', 'text'),
  next_step: pick(t, 'next', 'next_step', 'nextStep'),
})).filter((t) => t.student_id);
if (trackRows.length) must(await db.from('track').insert(trackRows), 'track');

// tasks
const taskRows = oTasks.map((t) => ({
  title: pick(t, 'title', 'task'),
  owner: pick(t, 'owner', 'who'),
  due: pick(t, 'due', 'date'),
  status: TASK_STATUS[pick(t, 'status')] ?? 'open',
  category: TASK_CAT[pick(t, 'category', 'cat')] ?? 'general',
  note: pick(t, 'note', 'notes'),
})).filter((t) => t.title);
if (taskRows.length) must(await db.from('tasks').insert(taskRows), 'tasks');

// platforms
const platRows = oPlatforms.map((p) => ({ name: pick(p, 'name'), url: pick(p, 'url', 'link'), grades: pick(p, 'grades'), subject: pick(p, 'subject'), description: pick(p, 'description', 'desc') }))
  .filter((p) => p.name && /^https?:\/\//.test(p.url ?? ''));
if (platRows.length) must(await db.from('platforms').insert(platRows), 'platforms');

// documents (links/text only)
const docRows = oDocs.map((d, i) => ({ title: pick(d, 'title', 'name'), category: pick(d, 'category', 'cat') ?? 'מסמכי תוכנית', kind: pick(d, 'kind', 'type') ?? 'link', url: pick(d, 'url', 'link'), description: pick(d, 'description', 'desc'), body: pick(d, 'body', 'text'), sort: num(pick(d, 'sort', 'order')) ?? i }))
  .filter((d) => d.title)
  .map((d) => ({ ...d, kind: ['link', 'doc', 'sheet', 'slides', 'pdf', 'text'].includes(d.kind) ? d.kind : 'link', url: /^https?:\/\//.test(d.url ?? '') ? d.url : null }));
if (docRows.length) must(await db.from('documents').insert(docRows), 'documents');

console.log('\n✓ Import finished. Students need new personal codes: generate them per student in the app.');
