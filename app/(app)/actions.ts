'use server';
import { revalidatePath } from 'next/cache';
import { randomInt } from 'crypto';
import { createClient, createAdmin } from '@/lib/supabase/server';
import { requireEditor, requireManager, requireStaffer } from '@/lib/auth';
import { hashInvite, newInviteCode } from '@/lib/accounts';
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

async function run(fn: () => Promise<unknown>): Promise<Result> {
  try {
    await fn();
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}
function check<T extends { error: { message: string } | null }>(r: T) {
  if (r.error) throw new Error(friendly(r.error.message));
  return r;
}
function friendly(msg: string) {
  if (/duplicate key.*staff_name/.test(msg)) return 'כבר יש איש/אשת צוות בשם הזה. הוסיפו משהו שמבדיל, למשל אות משם המשפחה.';
  if (/duplicate key/.test(msg)) return 'כבר קיים פריט כזה';
  if (/violates row-level security|permission denied/.test(msg)) return 'אין הרשאה לפעולה הזו';
  if (/foreign key/.test(msg)) return 'הפריט מקושר לנתונים אחרים';
  return msg;
}

/** Readable one-time password: no ambiguous characters. */
function tempPassword() {
  const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 12 }, () => a[randomInt(a.length)]).join('');
}

// ---------------- Lessons ----------------
export async function saveLesson(_: Result, f: FormData): Promise<Result> {
  return run(async () => {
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
      from_room: s(f, 'from_room'),
      status: s(f, 'status') ?? 'active',
      note: s(f, 'note'),
      needs_check: f.get('needs_check') === 'on',
    };
    if (!row.day || row.hour == null) throw new Error('חסרים יום ושעה');
    const { data } = check(
      id ? await sb.from('lessons').update(row).eq('id', id).select('id').single() : await sb.from('lessons').insert(row).select('id').single(),
    );
    const lessonId = data!.id as string;
    const studentIds = [...new Set(f.getAll('student_ids').map(String).filter(Boolean))];
    check(await sb.from('lesson_students').delete().eq('lesson_id', lessonId));
    if (studentIds.length) check(await sb.from('lesson_students').insert(studentIds.map((sid) => ({ lesson_id: lessonId, student_id: sid }))));
  });
}

/** Marks the sessions as checked (or flags them again). */
export async function setNeedsCheck(ids: string[], value: boolean): Promise<Result> {
  return run(async () => {
    await requireManager();
    if (!ids.length) throw new Error('חסר מפגש');
    check(await (await createClient()).from('lessons').update({ needs_check: value }).in('id', ids));
  });
}

export async function deleteLesson(id: string): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('lessons').delete().eq('id', id));
  });
}

export async function cancelOnce(lessonIds: string[], date: string): Promise<Result> {
  return run(async () => {
    await requireManager();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('תאריך לא תקין');
    const sb = await createClient();
    check(await sb.from('lesson_exceptions').upsert(lessonIds.map((lesson_id) => ({ lesson_id, date, kind: 'cancelled' })), { onConflict: 'lesson_id,date' }));
  });
}

export async function restoreOnce(exceptionId: string): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('lesson_exceptions').delete().eq('id', exceptionId));
  });
}

export async function toggleSlotOff(scope: string, ref: string, day: number, hour: number): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    const { data } = await sb.from('slot_off').select('id').match({ scope, ref, day, hour }).maybeSingle();
    if (data) check(await sb.from('slot_off').delete().eq('id', data.id));
    else check(await sb.from('slot_off').insert({ scope, ref, day, hour }));
  });
}

export async function saveTimetableCell(_: Result, f: FormData): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    const row = { class: s(f, 'class'), day: n(f, 'day'), hour: n(f, 'hour'), subject: s(f, 'subject'), teacher: s(f, 'teacher'), room: null };
    if (!row.subject) check(await sb.from('timetable').delete().match({ class: row.class, day: row.day, hour: row.hour }));
    else check(await sb.from('timetable').upsert(row, { onConflict: 'class,day,hour' }));
  });
}

// ---------------- Lesson log ----------------
export async function saveLog(_: Result, f: FormData): Promise<Result> {
  return run(async () => {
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
  return run(async () => {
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
    };
    if (!row.name || !row.class) throw new Error('שם וכיתה הם שדות חובה');
    check(id ? await sb.from('students').update(row).eq('id', id) : await sb.from('students').insert(row));
  });
}

/** Student goal / note — admin only, like every other change to a student. */
export async function saveStudentNotes(_: Result, f: FormData): Promise<Result> {
  return run(async () => {
    await requireManager();
    const id = s(f, 'id');
    if (!id) throw new Error('חסר תלמיד');
    check(
      await createAdmin()
        .from('students')
        .update({ personal_goal: s(f, 'personal_goal'), note: s(f, 'note') })
        .eq('id', id),
    );
  });
}

/** Deleting a student removes their lessons links, tracking and access immediately (FK cascade). */
export async function deleteStudent(id: string): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('students').delete().eq('id', id));
  });
}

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

export async function saveTrack(_: Result, f: FormData): Promise<Result> {
  return run(async () => {
    const me = await requireManager();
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
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('track').delete().eq('id', id));
  });
}

// ---------------- Staff ----------------
export async function saveStaff(_: Result, f: FormData): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    const id = s(f, 'id');
    const row = { name: s(f, 'name'), role_title: s(f, 'role_title'), phone: s(f, 'phone'), subjects: s(f, 'subjects'), is_lead: f.get('is_lead') === 'on' };
    if (!row.name) throw new Error('חסר שם');
    check(id ? await sb.from('staff').update(row).eq('id', id) : await sb.from('staff').insert(row));
  });
}

export async function deleteStaff(id: string): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('staff').delete().eq('id', id));
  });
}

// ---------------- Staff photos ----------------
/** A staff member may set their own photo; the admin may set anyone's. The image arrives already resized. */
export async function setStaffPhoto(staffId: string, f: FormData): Promise<Result> {
  return run(async () => {
    const me = await requireStaffer();
    if (me.role !== 'manager' && me.staffId !== staffId) throw new Error('אפשר לעדכן רק את התמונה שלך');
    const file = f.get('photo');
    if (!(file instanceof File) || file.size === 0) throw new Error('לא נבחרה תמונה');
    if (file.size > 1024 * 1024 || !/^image\/(webp|jpeg|png)$/.test(file.type)) throw new Error('התמונה לא תקינה');
    const admin = createAdmin();
    const { data: s } = await admin.from('staff').select('photo_path, photo_v').eq('id', staffId).single();
    if (!s) throw new Error('לא נמצא');
    const path = `${staffId}/${randomInt(1e9)}.${file.type.split('/')[1]}`;
    const up = await admin.storage.from('avatars').upload(path, file, { contentType: file.type, upsert: true });
    if (up.error) throw new Error('ההעלאה נכשלה');
    check(await admin.from('staff').update({ photo_path: path, photo_v: (s.photo_v ?? 0) + 1 }).eq('id', staffId));
    if (s.photo_path) await admin.storage.from('avatars').remove([s.photo_path]);
  });
}

export async function removeStaffPhoto(staffId: string): Promise<Result> {
  return run(async () => {
    const me = await requireStaffer();
    if (me.role !== 'manager' && me.staffId !== staffId) throw new Error('אפשר לעדכן רק את התמונה שלך');
    const admin = createAdmin();
    const { data: s } = await admin.from('staff').select('photo_path, photo_v').eq('id', staffId).single();
    if (s?.photo_path) await admin.storage.from('avatars').remove([s.photo_path]);
    check(await admin.from('staff').update({ photo_path: null, photo_v: (s?.photo_v ?? 0) + 1 }).eq('id', staffId));
  });
}

/** Photo for a signed-in user who isn't linked to a teacher (stored on the profile). */
export async function setMyPhoto(f: FormData): Promise<Result> {
  return run(async () => {
    const me = await requireStaffer();
    const file = f.get('photo');
    if (!(file instanceof File) || file.size === 0) throw new Error('לא נבחרה תמונה');
    if (file.size > 1024 * 1024 || !/^image\/(webp|jpeg|png)$/.test(file.type)) throw new Error('התמונה לא תקינה');
    const admin = createAdmin();
    const { data: p } = await admin.from('profiles').select('photo_path, photo_v').eq('id', me.id).single();
    const path = `u-${me.id}/${randomInt(1e9)}.${file.type.split('/')[1]}`;
    const up = await admin.storage.from('avatars').upload(path, file, { contentType: file.type, upsert: true });
    if (up.error) throw new Error('ההעלאה נכשלה');
    check(await admin.from('profiles').update({ photo_path: path, photo_v: (p?.photo_v ?? 0) + 1 }).eq('id', me.id));
    if (p?.photo_path) await admin.storage.from('avatars').remove([p.photo_path]);
  });
}

export async function removeMyPhoto(): Promise<Result> {
  return run(async () => {
    const me = await requireStaffer();
    const admin = createAdmin();
    const { data: p } = await admin.from('profiles').select('photo_path, photo_v').eq('id', me.id).single();
    if (p?.photo_path) await admin.storage.from('avatars').remove([p.photo_path]);
    check(await admin.from('profiles').update({ photo_path: null, photo_v: (p?.photo_v ?? 0) + 1 }).eq('id', me.id));
  });
}

// ---------------- Users (admin) ----------------
/** Creates a one-time invite code (valid 7 days). The new staff member signs up with it at /join. */
export async function createInvite(role: string): Promise<Result> {
  try {
    const me = await requireManager();
    if (!['manager', 'staff', 'viewer'].includes(role)) throw new Error('הרשאה לא תקינה');
    const admin = createAdmin();
    for (let i = 0; i < 5; i++) {
      const code = newInviteCode();
      const { error } = await admin.from('invites').insert({ code_hash: hashInvite(code), role, created_by: me.id });
      if (!error) {
        revalidatePath('/admin');
        return { ok: true, value: code };
      }
      if (!error.message.includes('duplicate')) throw new Error(error.message);
    }
    throw new Error('נסו שוב');
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}

export async function cancelInvite(id: string): Promise<Result> {
  return run(async () => {
    await requireManager();
    check(await createAdmin().from('invites').delete().eq('id', id).is('used_at', null));
  });
}

export async function resetUserPassword(userId: string): Promise<Result> {
  try {
    await requireManager();
    const password = tempPassword();
    const admin = createAdmin();
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new Error(error.message);
    await admin.from('profiles').update({ must_change_password: true }).eq('id', userId);
    return { ok: true, value: password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}

export async function setUserRole(userId: string, role: string): Promise<Result> {
  return run(async () => {
    const me = await requireManager();
    if (userId === me.id && role !== 'manager') throw new Error('אי אפשר להוריד לעצמך הרשאת אדמין');
    if (!['manager', 'staff', 'viewer'].includes(role)) throw new Error('הרשאה לא תקינה');
    const sb = await createClient();
    check(await sb.from('profiles').update({ role }).eq('id', userId));
  });
}

export async function linkUserStaff(userId: string, staffId: string | null): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    check(await sb.from('profiles').update({ staff_id: staffId }).eq('id', userId));
  });
}

export async function removeUser(userId: string): Promise<Result> {
  return run(async () => {
    const me = await requireManager();
    if (userId === me.id) throw new Error('אי אפשר למחוק את עצמך');
    const { error } = await createAdmin().auth.admin.deleteUser(userId);
    if (error) throw new Error(error.message);
  });
}

/** Signed-in user sets their own password (also clears the first-login flag). */
export async function changeOwnPassword(_: Result, f: FormData): Promise<Result> {
  try {
    await requireStaffer();
    const p1 = String(f.get('password') ?? '');
    const p2 = String(f.get('confirm') ?? '');
    if (p1.length < 8) throw new Error('לפחות 8 תווים');
    if (p1 !== p2) throw new Error('הסיסמאות לא זהות');
    const sb = await createClient();
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) throw new Error(/different from the old/.test(error.message) ? 'הסיסמה החדשה חייבת להיות שונה מהקודמת' : error.message);
    await sb.rpc('clear_password_flag');
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'שגיאה' };
  }
}

/** Restore a row to its previous state from the change history. */
export async function undoAudit(auditId: number): Promise<Result> {
  return run(async () => {
    await requireManager();
    const sb = await createClient();
    const { data: a } = await sb.from('audit_log').select('*').eq('id', auditId).single();
    if (!a) throw new Error('לא נמצא');
    const allowed = ['staff', 'students', 'timetable', 'lessons', 'lesson_exceptions', 'slot_off', 'lesson_log', 'track'];
    if (!allowed.includes(a.tbl)) throw new Error('לא ניתן לבטל');
    const admin = createAdmin();
    if (a.op === 'INSERT') check(await admin.from(a.tbl).delete().eq('id', a.row_id));
    else check(await admin.from(a.tbl).upsert(a.old_row));
  });
}
