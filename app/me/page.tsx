import { redirect } from 'next/navigation';
import clsx from 'clsx';
import WeekView from '@/components/WeekView';
import Notices from '@/components/Notices';
import Splash from '@/components/Splash';
import Brand from '@/components/Logo';
import { readStudentSession } from '@/lib/student-session';
import { createAdmin } from '@/lib/supabase/server';
import { logout } from '../login/actions';
import { DAYS, SCHOOL_DAYS, hourTime, nowInSchool, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'המערכת שלי' };

type L = { id: string; day: number; hour: number; subject: string; replaces: string | null; status: string; teacher: { name: string } | null };

/** Student home. Uses the service client, but every query is scoped to the student in the signed session. */
export default async function StudentHome() {
  const session = await readStudentSession();
  if (!session) redirect('/login');
  const sid = session.sid;
  const db = createAdmin();
  const { data: student } = await db.from('students').select('id, name, class, status, questionnaire_done, code_hash').eq('id', sid).maybeSingle();
  // Deleted, deactivated, or code was reset since this session began → no access.
  if (!student || student.status === 'inactive' || !student.code_hash || student.code_hash.slice(0, 16) !== session.v) redirect('/logout-student');

  const { data: links } = await db.from('lesson_students').select('lesson_id').eq('student_id', sid);
  const ids = (links ?? []).map((l) => l.lesson_id);
  const { data: raw } = ids.length
    ? await db.from('lessons').select('id, day, hour, subject, replaces, status, teacher:staff!lessons_teacher_id_fkey(name)').in('id', ids)
    : { data: [] };
  const lessons = ((raw ?? []) as unknown as L[]).filter((l) => l.status === 'active');

  const today = todayISO();
  const in14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const { data: exc } = ids.length
    ? await db.from('lesson_exceptions').select('id, lesson_id, date').in('lesson_id', ids).gte('date', today).lte('date', in14)
    : { data: [] };

  const now = nowInSchool();
  const todays = lessons.filter((l) => l.day === now.day).sort((a, b) => a.hour - b.hour);
  const cancelledToday = new Set((exc ?? []).filter((e) => e.date === today).map((e) => e.lesson_id));
  const current = todays.find((l) => l.hour === now.hour && !cancelledToday.has(l.id));
  const next = todays.find((l) => !cancelledToday.has(l.id) && (now.hour != null ? l.hour > now.hour : now.nextHour != null && l.hour >= now.nextHour));
  const focus = current ?? next;

  const notices = (exc ?? []).map((e) => {
    const l = lessons.find((x) => x.id === e.lesson_id);
    return { id: e.id, text: `${l?.subject ?? 'שיעור'} ביום ${l ? DAYS[l.day] : ''} ${e.date.slice(8, 10)}.${e.date.slice(5, 7)} (שעה ${l?.hour}) לא מתקיים.` };
  });

  // The whole week: the class timetable, with the room sessions taking their place
  const { data: tt } = await db.from('timetable').select('day, hour, subject, teacher').eq('class', student.class);
  const cells: Record<string, React.ReactNode> = {};
  for (const r of tt ?? [])
    cells[`${r.day}-${r.hour}`] = (
      <div className="rounded-md bg-mist-50 px-2.5 py-1.5">
        <div className="text-[14px] font-semibold text-ink-700">{r.subject}</div>
        {r.teacher && <div className="truncate text-[12px] text-ink-400">{r.teacher}</div>}
      </div>
    );
  for (const l of lessons)
    cells[`${l.day}-${l.hour}`] = (
      <div className="rounded-md border-r-[3px] border-teal-500 bg-teal-50 px-2.5 py-1.5">
        <div className="text-[14px] font-bold text-ink-900">{l.subject}</div>
        <div className="text-[12px] text-teal-700">בחדר מל&quot;א{l.teacher?.name ? ` · ${l.teacher.name}` : ''}</div>
      </div>
    );

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6">
      <Splash />
      <header className="mb-10 flex items-center justify-between border-b border-mist-200 pb-4">
        <Brand />
        <form action={logout}><button className="text-sm text-ink-400 hover:text-ink-800">יציאה</button></form>
      </header>

      <Notices items={notices} />

      <div className="mb-10">
        <div className="eyebrow mb-1">כיתה {student.class}</div>
        <h1 className="text-[36px]">היי {student.name.split(' ').slice(-1)[0]}</h1>
      </div>

      <section className={clsx('mb-12 p-6', focus ? 'bg-ink-800 text-white' : 'border border-mist-200 bg-white')}>
        <div className={clsx('eyebrow', focus && 'text-mist-400')}>{current ? 'עכשיו בחדר מל"א' : 'הבא בחדר מל"א היום'}</div>
        {focus ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-display text-[34px] leading-tight">{focus.subject}</div>
              <div className="mt-1 text-mist-300">{focus.teacher?.name}{focus.replaces && ` · במקום ${focus.replaces}`}</div>
            </div>
            <div className="text-left">
              <div className="num text-[44px] text-white">{focus.hour}</div>
              <div className="text-[13px] text-mist-400" dir="ltr">{hourTime(focus.hour)}</div>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-lg">אין עוד שיעורים בחדר היום.</p>
        )}
      </section>

      {!student.questionnaire_done && (
        <p className="mb-12 border-r-[3px] border-sun-400 bg-sun-100 px-4 py-3 text-[15px]">עוד לא מילאת את השאלון. אפשר לבקש אותו מהמורה בחדר.</p>
      )}

      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2>המערכת שלי</h2>
        <span className="flex items-center gap-2 text-[13px] text-ink-500">
          <span className="h-3 w-3 rounded-sm border-r-[3px] border-teal-500 bg-teal-50" /> בחדר מל&quot;א
        </span>
      </div>
      <WeekView days={SCHOOL_DAYS} cells={cells} today={now.day} nowHour={now.hour} emptyText="אין שיעורים ביום הזה" />
    </main>
  );
}
