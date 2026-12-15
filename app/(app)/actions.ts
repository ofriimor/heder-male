'use server';
import { revalidatePath } from 'next/cache';
import { randomInt } from 'crypto';
import { createClient, createAdmin } from '@/lib/supabase/server';
import { requireEditor, requireManager } from '@/lib/auth';
import { hashStudentCode } from '@/lib/student-session';

export type Result = { ok?: true; error?: string; value?: string } | null;

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return v == null ? null : String(v).trim() || null;
};
const n = (f: FormData, k: string) => {
  const v = s(f, k);
  return v == null ? null : Number(v);
};
const httpOnly = (url: string | null) => {
  if (url && !/^https?:\/\//i.test(url)) throw new Error('קישור חייב להתחיל ב-http או https');
  return url;
};

async function run(paths: string[], fn: () => Promise<unknown>): Promise<Result> {
  try {
    await fn();
    paths.forEach((p) => revalidatePath(p, 'layout'));
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}
function check<T extends { error: { message: string } | null }>(r: T) {
  if (r.error) throw new Error(r.error.message);
  return r;
}

// ---------------- Lessons ----------------
export async function saveLesson(_: Result, f: FormData): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      day: n(f, 'day'),
      hour: n(f, 'hour'),
      class: s(f, 'class'),
      subject: s(f, 'subject') ?? 'מל"א',
      teacher_id: s(f, 'teacher_id'),
      co_teacher_id: s(f, 'co_teacher_id'),
      replaces: s(f, 'replaces'),
      room: s(f, 'room'),
      status: s(f, 'status') ?? 'active',
      note: s(f, 'note'),
      from_room: s(f, 'from_room'),
      needs_check: f.get('needs_check') === 'on',
    };
    const { data } = check(
      id
        ? await sb.from('lessons').update(row).eq('id', id).select('id').single()
        : await sb.from('lessons').insert(row).select('id').single(),
    );
    const lessonId = data!.id as string;
    const studentIds = f.getAll('student_ids').map(String).filter(Boolean);
    check(await sb.from('lesson_students').delete().eq('lesson_id', lessonId));
    if (studentIds.length)
      check(await sb.from('lesson_students').insert(studentIds.map((sid) => ({ lesson_id: lessonId, student_id: sid }))));
  });
}

export async function deleteLesson(id: string): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('lessons').delete().eq('id', id));
  });
}

export async function cancelOnce(lessonId: string, date: string, note?: string): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('lesson_exceptions').upsert({ lesson_id: lessonId, date, kind: 'cancelled', note: note ?? null }, { onConflict: 'lesson_id,date' }));
  });
}

export async function restoreOnce(exceptionId: string): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('lesson_exceptions').delete().eq('id', exceptionId));
  });
}

export async function toggleSlotOff(scope: string, ref: string, day: number, hour: number): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    const { data } = await sb.from('slot_off').select('id').match({ scope, ref, day, hour }).maybeSingle();
    if (data) check(await sb.from('slot_off').delete().eq('id', data.id));
    else check(await sb.from('slot_off').insert({ scope, ref, day, hour }));
  });
}

// ---------------- Lesson log ----------------
export async function saveLog(_: Result, f: FormData): Promise<Result> {
  return run(['/log'], async () => {
    const me = await requireEditor();
    const sb = await createClient();
    const happened = s(f, 'happened') === 'yes';
    const summary = s(f, 'summary');
    if (summary && summary.length > 4000) throw new Error('עד 4,000 תווים');
    const ids = f.getAll('lesson_id').map(String).filter(Boolean);
    if (!ids.length) throw new Error('חסר מפגש');
    const date = s(f, 'date');
    const reason = happened ? null : s(f, 'reason_other') ?? s(f, 'reason');
    check(
      await sb.from('lesson_log').upsert(
        ids.map((lesson_id) => ({ lesson_id, date, happened, reason, summary, author_id: me.id, author_name: me.name })),
        { onConflict: 'lesson_id,date' },
      ),
    );
  });
}

// ---------------- Students ----------------
export async function saveStudent(_: Result, f: FormData): Promise<Result> {
  return run(['/students'], async () => {
    await requireManager();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      name: s(f, 'name'),
      class: s(f, 'class'),
      status: s(f, 'status') ?? 'active',
      schedule_type: s(f, 'schedule_type') ?? 'regular',
      schedule_note: s(f, 'schedule_note'),
      personal_goal: s(f, 'personal_goal'),
      note: s(f, 'note'),
      questionnaire_done: f.get('questionnaire_done') === 'on',
    };
    if (!row.name || !row.class) throw new Error('שם וכיתה הם שדות חובה');
    check(id ? await sb.from('students').update(row).eq('id', id) : await sb.from('students').insert(row));
  });
}

/** Staff (not only managers) may update the goal / notes of a student. */
export async function saveStudentNotes(_: Result, f: FormData): Promise<Result> {
  return run(['/students'], async () => {
    await requireEditor();
    // RLS allows only managers to update students, so do this narrow update with the admin client.
    const admin = createAdmin();
    check(
      await admin
        .from('students')
        .update({ personal_goal: s(f, 'personal_goal'), note: s(f, 'note'), questionnaire_done: f.get('questionnaire_done') === 'on' })
        .eq('id', s(f, 'id')!),
    );
  });
}

export async function deleteStudent(id: string): Promise<Result> {
  return run(['/students'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('students').delete().eq('id', id));
  });
}

/** Generates a fresh personal code (shown once) and stores only its HMAC. */
export async function resetStudentCode(id: string): Promise<Result> {
  try {
    await requireManager();
    const admin = createAdmin();
    for (let i = 0; i < 5; i++) {
      const code = String(randomInt(100000, 1000000));
      const { error } = await admin.from('students').update({ code_hash: hashStudentCode(code) }).eq('id', id);
      if (!error) return { ok: true, value: code };
      if (!error.message.includes('duplicate')) throw new Error(error.message);
    }
    throw new Error('נסו שוב');
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}

// ---------------- Track ----------------
export async function saveTrack(_: Result, f: FormData): Promise<Result> {
  return run(['/students'], async () => {
    const me = await requireEditor();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      student_id: s(f, 'student_id'),
      date: s(f, 'date'),
      type: s(f, 'type') ?? 'שיחה',
      staff_name: s(f, 'staff_name') ?? me.name,
      title: s(f, 'title'),
      notes: s(f, 'notes'),
      next_step: s(f, 'next_step'),
    };
    if (!row.title) throw new Error('חסרה כותרת');
    check(id ? await sb.from('track').update(row).eq('id', id) : await sb.from('track').insert(row));
  });
}

export async function deleteTrack(id: string): Promise<Result> {
  return run(['/students'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('track').delete().eq('id', id));
  });
}

// ---------------- Tasks ----------------
export async function saveTask(_: Result, f: FormData): Promise<Result> {
  return run(['/tasks', '/'], async () => {
    await requireEditor();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      title: s(f, 'title'),
      owner: s(f, 'owner'),
      due: s(f, 'due'),
      status: s(f, 'status') ?? 'open',
      category: s(f, 'category') ?? 'general',
      note: s(f, 'note'),
    };
    if (!row.title) throw new Error('חסרה כותרת');
    check(id ? await sb.from('tasks').update(row).eq('id', id) : await sb.from('tasks').insert(row));
  });
}

export async function setTaskStatus(id: string, status: string): Promise<Result> {
  return run(['/tasks', '/'], async () => {
    await requireEditor();
    const sb = await createClient();
    check(await sb.from('tasks').update({ status }).eq('id', id));
  });
}

export async function deleteTask(id: string): Promise<Result> {
  return run(['/tasks', '/'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('tasks').delete().eq('id', id));
  });
}

// ---------------- Materials / platforms / documents ----------------
export async function saveMaterial(row: {
  grade: string;
  subject: string;
  title: string;
  kind: 'file' | 'link';
  url?: string | null;
  file_path?: string | null;
  mime?: string | null;
  size?: number | null;
}): Promise<Result> {
  return run(['/materials'], async () => {
    const me = await requireEditor();
    const sb = await createClient();
    if (!row.title || !row.grade || !row.subject) throw new Error('חסרים פרטים');
    check(await sb.from('materials').insert({ ...row, url: httpOnly(row.url ?? null), uploaded_by: me.name }));
  });
}

export async function deleteMaterial(id: string): Promise<Result> {
  return run(['/materials'], async () => {
    await requireManager();
    const sb = await createClient();
    const { data } = await sb.from('materials').select('file_path').eq('id', id).single();
    if (data?.file_path) await sb.storage.from('files').remove([data.file_path]);
    check(await sb.from('materials').delete().eq('id', id));
  });
}

export async function renameMaterial(id: string, title: string): Promise<Result> {
  return run(['/materials'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('materials').update({ title }).eq('id', id));
  });
}

export async function savePlatform(_: Result, f: FormData): Promise<Result> {
  return run(['/materials'], async () => {
    await requireManager();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      name: s(f, 'name'),
      url: httpOnly(s(f, 'url')),
      grades: s(f, 'grades'),
      subject: s(f, 'subject'),
      description: s(f, 'description'),
    };
    check(id ? await sb.from('platforms').update(row).eq('id', id) : await sb.from('platforms').insert(row));
  });
}

export async function deletePlatform(id: string): Promise<Result> {
  return run(['/materials'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('platforms').delete().eq('id', id));
  });
}

export async function saveDocument(_: Result, f: FormData): Promise<Result> {
  return run(['/documents'], async () => {
    await requireManager();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      title: s(f, 'title'),
      category: s(f, 'category'),
      kind: s(f, 'kind') ?? 'link',
      url: httpOnly(s(f, 'url')),
      description: s(f, 'description'),
      body: s(f, 'body'),
      sort: n(f, 'sort') ?? 0,
    };
    check(id ? await sb.from('documents').update(row).eq('id', id) : await sb.from('documents').insert(row));
  });
}

export async function deleteDocument(id: string): Promise<Result> {
  return run(['/documents'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('documents').delete().eq('id', id));
  });
}

// ---------------- Gallery ----------------
export async function saveMedia(row: { album_id: string | null; type: 'image' | 'video'; file_path: string; caption: string | null; taken_on: string | null }): Promise<Result> {
  return run(['/gallery'], async () => {
    await requireEditor();
    const sb = await createClient();
    check(await sb.from('media').insert(row));
  });
}

export async function deleteMedia(id: string): Promise<Result> {
  return run(['/gallery'], async () => {
    await requireManager();
    const sb = await createClient();
    const { data } = await sb.from('media').select('file_path').eq('id', id).single();
    if (data?.file_path) await sb.storage.from('files').remove([data.file_path]);
    check(await sb.from('media').delete().eq('id', id));
  });
}

// ---------------- Staff & users (manager) ----------------
export async function saveStaff(_: Result, f: FormData): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = {
      name: s(f, 'name'),
      role_title: s(f, 'role_title'),
      phone: s(f, 'phone'),
      is_lead: f.get('is_lead') === 'on',
      mila_hours: n(f, 'mila_hours') ?? 0,
      individual_hours: n(f, 'individual_hours') ?? 0,
      sort: n(f, 'sort') ?? 0,
    };
    if (!row.name) throw new Error('חסר שם');
    check(id ? await sb.from('staff').update(row).eq('id', id) : await sb.from('staff').insert(row));
  });
}

export async function deleteStaff(id: string): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('staff').delete().eq('id', id));
  });
}

export async function inviteUser(_: Result, f: FormData): Promise<Result> {
  return run(['/admin'], async () => {
    await requireManager();
    const email = s(f, 'email');
    const full_name = s(f, 'full_name') ?? '';
    const role = s(f, 'role') ?? 'staff';
    if (!email) throw new Error('חסר אימייל');
    if (!['manager', 'staff', 'viewer'].includes(role)) throw new Error('תפקיד לא תקין');
    const admin = createAdmin();
    const { error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name, role } });
    if (error) throw new Error(error.message);
  });
}

export async function setUserRole(userId: string, role: string): Promise<Result> {
  return run(['/admin'], async () => {
    const me = await requireManager();
    if (userId === me.id && role !== 'manager') throw new Error('אי אפשר להוריד לעצמך הרשאת מנהלת');
    const sb = await createClient();
    check(await sb.from('profiles').update({ role }).eq('id', userId));
  });
}

export async function linkUserStaff(userId: string, staffId: string | null): Promise<Result> {
  return run(['/admin'], async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('profiles').update({ staff_id: staffId }).eq('id', userId));
  });
}

export async function removeUser(userId: string): Promise<Result> {
  return run(['/admin'], async () => {
    const me = await requireManager();
    if (userId === me.id) throw new Error('אי אפשר למחוק את עצמך');
    const { error } = await createAdmin().auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);
  });
}

// ---------------- Class timetable (manager) ----------------
export async function saveTimetableCell(_: Result, f: FormData): Promise<Result> {
  return run(['/timetable', '/now'], async () => {
    await requireManager();
    const sb = await createClient();
    const row = { class: s(f, 'class'), day: n(f, 'day'), hour: n(f, 'hour'), subject: s(f, 'subject'), teacher: s(f, 'teacher'), room: s(f, 'room') };
    if (!row.subject) {
      check(await sb.from('timetable').delete().match({ class: row.class, day: row.day, hour: row.hour }));
    } else {
      check(await sb.from('timetable').upsert(row, { onConflict: 'class,day,hour' }));
    }
  });
}

/** Restore a row to its previous state from the change history. */
export async function undoAudit(auditId: number): Promise<Result> {
  return run(['/'], async () => {
    await requireManager();
    const sb = await createClient();
    const { data: a } = await sb.from('audit_log').select('*').eq('id', auditId).single();
    if (!a) throw new Error('לא נמצא');
    const allowed = ['staff', 'students', 'timetable', 'lessons', 'lesson_exceptions', 'slot_off', 'lesson_log', 'track', 'tasks', 'platforms', 'materials', 'documents', 'media'];
    if (!allowed.includes(a.tbl)) throw new Error('לא ניתן לבטל');
    const admin = createAdmin(); // needed to restore columns hidden from clients (e.g. code_hash)
    if (a.op === 'INSERT') check(await admin.from(a.tbl).delete().eq('id', a.row_id));
    else check(await admin.from(a.tbl).upsert(a.old_row));
  });
}
