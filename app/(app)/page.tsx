import Link from 'next/link';
import clsx from 'clsx';
import ShareBar from '@/components/ShareBar';
import LessonBlock from '@/components/LessonBlock';
import { Section } from '@/components/PageHeader';
import { getLessons, getStaff, getStudents, getExceptions } from '@/lib/data';
import { groupLessons, type LessonGroup } from '@/lib/group';
import { createClient } from '@/lib/supabase/server';
import { requireStaffer } from '@/lib/auth';
import { DAYS, HOURS, SCHOOL_DAYS, hourTime, nowInSchool, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function Today() {
  const me = await requireStaffer();
  const today = todayISO();
  const now = nowInSchool();
  const schoolDay = SCHOOL_DAYS.includes(now.day);
  const day = schoolDay ? now.day : 1;

  const sb = await createClient();
  const [students, lessons, staff, exceptions, { data: tasks }] = await Promise.all([
    getStudents(),
    getLessons(),
    getStaff(),
    getExceptions(today, today),
    sb.from('tasks').select('id, title, due, status, owner').neq('status', 'done').order('due', { nullsFirst: false }),
  ]);

  const cancelled = new Set(exceptions.map((e) => e.lesson_id));
  const groups = groupLessons(lessons);
  const todays = groups.filter((g) => g.day === day);
  const byHour = new Map<number, LessonGroup[]>();
  for (const g of todays) byHour.set(g.hour, [...(byHour.get(g.hour) ?? []), g]);
  const hoursToday = HOURS.filter((h) => byHour.has(h.n));

  const focusHour = schoolDay ? (now.hour ?? now.nextHour) : hoursToday[0]?.n ?? null;
  const isLive = schoolDay && now.hour != null && byHour.has(now.hour);
  const focus = focusHour ? (byHour.get(focusHour) ?? []).filter((g) => g.status === 'active') : [];

  const active = students.filter((s) => s.status === 'active');
  const noQ = active.filter((s) => !s.questionnaire_done).length;
  const weekly = groups.filter((g) => g.status === 'active').length;
  const flagged = groups.filter((g) => g.needsCheck);
  const openTasks = tasks ?? [];
  const overdue = openTasks.filter((t) => t.due && t.due < today);
  const teachersToday = new Set(todays.map((g) => g.teacher).filter(Boolean)).size;

  const [, m, d] = today.split('-');

  const share = [
    `*חדר מל"א — יום ${DAYS[day]} ${d}.${m}*`,
    ...hoursToday.map((h) => {
      const gs = (byHour.get(h.n) ?? []).filter((g) => g.status === 'active');
      return gs.length ? `\n*שעה ${h.n}* (${h.from})\n${gs.map((g) => `• ${g.subject} — ${g.teacher ?? ''} · ${g.classes.join(' ')}`).join('\n')}` : '';
    }),
  ].join('\n');

  return (
    <>
      {/* Masthead: the date, set large, like a wall calendar */}
      <header className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-mist-200 pb-6">
        <div className="flex items-end gap-5">
          <div className="num text-[64px] tracking-tight sm:text-[76px]" dir="ltr">{d}.{m}</div>
          <div className="pb-2">
            <div className="font-display text-2xl">יום {DAYS[now.day] ?? ''}</div>
            <div className="text-[15px] text-ink-500">
              {schoolDay ? `שלום ${me.name.split(' ')[0]}` : 'אין לימודים היום · מוצגת מערכת יום ראשון'}
            </div>
          </div>
        </div>
        <ShareBar text={share} />
      </header>

      <div className="grid gap-12 lg:grid-cols-[1fr_280px]">
        <div className="space-y-12">
          {/* Now */}
          <Section
            title={isLive ? `עכשיו · שעה ${focusHour}` : focusHour ? `הבא · שעה ${focusHour}` : 'היום'}
            aside={focusHour ? <span className="text-ink-400" dir="ltr">{hourTime(focusHour)}</span> : null}
          >
            {focus.length === 0 ? (
              <p className="panel-pad text-ink-400">{schoolDay && hoursToday.length === 0 ? 'אין שיעורים בחדר היום.' : 'החדר פנוי בשעה הזו.'}</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {focus.map((g) => (
                  <div key={g.key} className={clsx('panel border-r-[3px] border-r-teal-500 p-4', cancelled.has(g.lessons[0].id) && 'opacity-50')}>
                    <div className="font-display text-xl">{g.subject}</div>
                    <div className="mt-1 text-[15px] text-ink-600">{[g.teacher, g.coTeacher].filter(Boolean).join(' ו')}</div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {g.classes.map((c) => <span key={c} className="pill-mute">{c}</span>)}
                      {g.studentIds.length > 0 && <span className="pill-room">{g.studentIds.length} תלמידים</span>}
                    </div>
                    {g.lessons[0].from_room && (
                      <div className="mt-3 text-[13px] text-ink-400">יוצאים מ: {[...new Set(g.lessons.map((l) => l.from_room).filter(Boolean))].join(' · ')}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Day timeline */}
          <Section title={schoolDay ? 'סדר היום' : `יום ${DAYS[day]}`} aside={<Link href="/schedule" className="link">כל השבוע</Link>}>
            {hoursToday.length === 0 ? (
              <p className="text-ink-400">אין שיעורים.</p>
            ) : (
              <ol className="border-b border-mist-200">
                {hoursToday.map((h) => {
                  const past = schoolDay && now.time >= h.to;
                  const live = schoolDay && now.hour === h.n;
                  return (
                    <li key={h.n} className={clsx('flex gap-5 border-t border-mist-200 py-3', past && 'opacity-40', live && 'bg-sun-50')}>
                      <div className="w-16 shrink-0 pt-0.5">
                        <div className="num text-xl">{h.n}</div>
                        <div className="text-[11px] text-ink-400" dir="ltr">{h.from}</div>
                      </div>
                      <div className="grid flex-1 gap-1.5 sm:grid-cols-2">
                        {(byHour.get(h.n) ?? []).map((g) => (
                          <LessonBlock key={g.key} g={g} cancelled={g.lessons.every((l) => cancelled.has(l.id))} />
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>
        </div>

        {/* Side column: only what needs action */}
        <aside className="space-y-10">
          <div>
            <div className="eyebrow mb-3">השבוע בחדר</div>
            <dl className="grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-4">
              {[
                [weekly, 'מפגשים בשבוע'],
                [active.length, 'תלמידים'],
                [schoolDay ? teachersToday : staff.length, schoolDay ? 'מורים היום' : 'מורים'],
              ].map(([n, l]) => (
                <div key={String(l)} className="flex items-baseline gap-3">
                  <dt className="num text-[32px]">{n}</dt>
                  <dd className="text-sm text-ink-500">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          {(flagged.length > 0 || overdue.length > 0 || noQ > 0) && (
            <div>
              <div className="eyebrow mb-3">דורש תשומת לב</div>
              <ul className="space-y-3 text-[15px]">
                {flagged.slice(0, 5).map((g) => (
                  <li key={g.key} className="border-r-[3px] border-sun-400 pr-3">
                    <div className="font-semibold">
                      {g.status === 'attention' && !g.teacher ? 'אין מענה' : g.subject} · {g.classes.join(' ')}
                    </div>
                    <div className="text-[13px] text-ink-500">יום {DAYS[g.day]}, שעה {g.hour}</div>
                  </li>
                ))}
                {flagged.length > 5 && (
                  <li><Link href="/schedule?check=1" className="link text-sm">עוד {flagged.length - 5} לבדיקה</Link></li>
                )}
                {overdue.map((t) => (
                  <li key={t.id} className="border-r-[3px] border-sun-400 pr-3">
                    <div className="font-semibold">{t.title}</div>
                    <div className="text-[13px] text-ink-500">משימה באיחור{t.owner && ` · ${t.owner}`}</div>
                  </li>
                ))}
                {noQ > 0 && (
                  <li className="border-r-[3px] border-sun-400 pr-3">
                    <Link href="/students?q=noq" className="font-semibold hover:underline">{noQ} תלמידים טרם מילאו שאלון</Link>
                  </li>
                )}
              </ul>
            </div>
          )}

          {openTasks.length > 0 && (
            <div>
              <div className="mb-3 flex items-baseline justify-between">
                <div className="eyebrow">משימות פתוחות</div>
                <Link href="/tasks" className="link text-sm">הכול</Link>
              </div>
              <ul className="divide-y divide-mist-200 border-y border-mist-200 text-[15px]">
                {openTasks.slice(0, 5).map((t) => (
                  <li key={t.id} className="flex justify-between gap-3 py-2">
                    <span>{t.title}</span>
                    {t.due && <span className="shrink-0 text-[13px] text-ink-400" dir="ltr">{t.due.slice(8, 10)}.{t.due.slice(5, 7)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
