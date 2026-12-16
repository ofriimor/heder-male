import Link from 'next/link';
import clsx from 'clsx';
import LessonBlock from '@/components/LessonBlock';
import { getWorld, getExceptions } from '@/lib/data';
import { groupLessons, type LessonGroup } from '@/lib/group';
import { issues } from '@/lib/insights';
import { requireStaffer } from '@/lib/auth';
import { DAYS, HOURS, SCHOOL_DAYS, hourTime, nowInSchool, todayISO, count } from '@/lib/constants';
import FaceIdPrompt from '@/components/FaceIdPrompt';
import AutoRefresh from '@/components/AutoRefresh';
import DayRibbon from '@/components/DayRibbon';
import { greetingFor } from '@/lib/greeting';

export const dynamic = 'force-dynamic';

export default async function Today() {
  const me = await requireStaffer();
  const today = todayISO();
  const now = nowInSchool();
  const schoolDay = SCHOOL_DAYS.includes(now.day);
  const day = schoolDay ? now.day : 1;
  const [w, exceptions] = await Promise.all([getWorld(), getExceptions(today, today)]);

  const cancelled = new Set(exceptions.map((e) => e.lesson_id));
  const groups = groupLessons(w.lessons).filter((g) => g.day === day);
  const byHour = new Map<number, LessonGroup[]>();
  for (const g of groups) byHour.set(g.hour, [...(byHour.get(g.hour) ?? []), g]);
  const hours = HOURS.filter((h) => byHour.has(h.n));

  const isMine = (g: LessonGroup) => !!me.staffId && g.lessons.some((l) => l.teacher_id === me.staffId || l.co_teacher_id === me.staffId);
  const mine = groups.filter((g) => g.status === 'active' && isMine(g));
  const myNext = schoolDay ? mine.find((g) => (now.hour != null ? g.hour >= now.hour : now.nextHour != null && g.hour >= now.nextHour)) : mine[0];

  const live = schoolDay && now.hour != null ? (byHour.get(now.hour) ?? []).filter((g) => g.status === 'active') : [];
  const studentsNow = new Set(live.flatMap((g) => g.studentIds)).size;
  const { noAnswer, flagged, unassigned, clashes } = issues(w);
  const isAdmin = me.role === 'manager';
  const myWeek = groupLessons(w.lessons.filter((l) => l.status === 'active' && !!me.staffId && (l.teacher_id === me.staffId || l.co_teacher_id === me.staffId)));
  const [, m, d] = today.split('-');
  const weeklyMeetings = new Set(w.lessons.filter((l) => l.status === 'active').map((l) => `${l.day}-${l.hour}-${l.teacher_id}`)).size;

  return (
    <>
      <AutoRefresh />
      <FaceIdPrompt />
      {/* Hero — date, the room right now, your next session, and the day as a live strip */}
      <section className="relative mb-10 overflow-hidden rounded-2xl bg-ink-800 text-white">
        <div aria-hidden className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-teal-500/20" />
        <div className="relative px-6 pb-6 pt-7 sm:px-9 sm:pt-9">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <div>
              <div className="text-[15px] text-mist-300">{greetingFor(me.name)}</div>
              <div className="mt-1 flex items-end gap-4">
                <span className="num text-[60px] text-white sm:text-[76px]" dir="ltr">{d}.{m}</span>
                <span className="pb-2 font-display text-2xl text-sun-200 sm:text-3xl">יום {DAYS[now.day] ?? ''}</span>
              </div>
            </div>
            <div className="max-w-sm space-y-3 text-[15px]">
              {schoolDay && now.hour != null ? (
                <p className="text-lg leading-snug">
                  {live.length ? (
                    <>
                      בחדר עכשיו <b className="text-sun-200">{count(live.length, 'קבוצה אחת', 'קבוצות')}</b>
                      {studentsNow > 0 && <>, {count(studentsNow, 'תלמיד אחד', 'תלמידים')}</>}
                    </>
                  ) : (
                    'החדר פנוי בשעה הזו'
                  )}
                </p>
              ) : (
                <p className="text-mist-300">{schoolDay ? (hours.length ? `היום ${count(hours.length, 'שעה אחת', 'שעות')} פעילות בחדר` : 'אין מפגשים בחדר היום') : 'מוצגת מערכת יום ראשון'}</p>
              )}
              {myNext && (
                <div className="rounded-xl bg-white/10 px-4 py-3">
                  <div className="text-[13px] font-semibold text-sun-200">המפגש הבא שלך · שעה {myNext.hour} · <span dir="ltr">{hourTime(myNext.hour).split('–')[0]}</span></div>
                  <div className="mt-0.5">
                    <b className="text-lg">{myNext.subject}</b>
                    <span className="text-mist-300"> · {myNext.classes.join(' ')}{myNext.studentIds.length > 0 && ` · ${count(myNext.studentIds.length, 'תלמיד אחד', 'תלמידים')}`}</span>
                  </div>
                </div>
              )}
              {me.staffId && !myNext && schoolDay && <p className="text-mist-300">אין לך עוד מפגשים בחדר היום.</p>}
            </div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-5">
            <DayRibbon live={schoolDay} slots={hours.map((h) => ({ n: h.n, room: (byHour.get(h.n) ?? []).filter((g) => g.status === 'active').length, mine: (byHour.get(h.n) ?? []).some(isMine) }))} />
          </div>
        </div>
      </section>

      <div className="grid gap-12 lg:grid-cols-[1fr_300px]">
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="section-title">{schoolDay ? 'היום בחדר' : `יום ${DAYS[day]} בחדר`}</h2>
            <Link href="/schedule" className="link text-sm">לכל השבוע</Link>
          </div>
          {hours.length === 0 ? (
            <p className="panel-pad text-ink-400">אין מפגשים.</p>
          ) : (
            <ol className="panel divide-y divide-mist-200 overflow-hidden">
              {hours.map((h) => {
                const past = schoolDay && now.time >= h.to;
                const isNow = schoolDay && now.hour === h.n;
                return (
                  <li key={h.n} className={clsx('flex gap-4 px-4 py-3 sm:px-5', isNow && 'bg-sun-100', past && 'opacity-50')}>
                    <div className="w-14 shrink-0 pt-0.5">
                      <div className="num text-xl">{h.n}</div>
                      <div className="text-[11px] text-ink-400" dir="ltr">{h.from}</div>
                      {isNow && <div className="mt-1 text-[11px] font-bold text-sun-700">עכשיו</div>}
                    </div>
                    <div className="grid flex-1 gap-1.5 sm:grid-cols-2">
                      {(byHour.get(h.n) ?? []).map((g) => (
                        <LessonBlock key={g.key} g={g} mine={isMine(g)} cancelled={g.lessons.every((l) => cancelled.has(l.id))} count />
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {me.staffId && mine.length > 0 && (
            <p className="mt-3 text-[13px] text-ink-400">
              <span className="ml-1.5 inline-block h-2.5 w-2.5 translate-y-px rounded-sm bg-sun-100 ring-1 ring-ink-800" />
              המפגשים שלך מסומנים בצהוב
            </p>
          )}
        </section>

        <aside className="space-y-10">
          {isAdmin ? (
          <div>
              <h2 className="section-title warm mb-4">דורש החלטה</h2>
              {noAnswer.length + flagged.length + unassigned.length + clashes.length === 0 ? (
                <p className="text-[15px] text-ink-400">אין פתוחים. הכול משובץ.</p>
              ) : (
                <ul className="space-y-2.5 text-[15px]">
                  {noAnswer.map((g) => (
                    <li key={g.key} className="rounded-lg bg-sun-100 px-3.5 py-2.5">
                      <b>אין מענה</b> · {g.classes.join(' ')}
                      <div className="text-[13px] text-ink-500">יום {DAYS[g.day]}, שעה {g.hour}{g.lessons[0].replaces && ` · במקום ${g.lessons[0].replaces}`}</div>
                    </li>
                  ))}
                  {clashes.map((c) => (
                    <li key={c.student.id + c.day + c.hour} className="rounded-lg bg-sun-100 px-3.5 py-2.5">
                      <Link href={`/students/${c.student.id}`} className="font-bold hover:underline">{c.student.name}</Link> משובץ/ת פעמיים
                      <div className="text-[13px] text-ink-500">יום {DAYS[c.day]}, שעה {c.hour}</div>
                    </li>
                  ))}
                  {unassigned.length > 0 && (
                    <li className="rounded-lg bg-sun-100 px-3.5 py-2.5">
                      <b>{count(unassigned.length, 'תלמיד אחד', 'תלמידים')}</b> בלי שיבוץ בחדר
                      <div className="text-[13px] text-ink-500">{unassigned.slice(0, 3).map((s) => s.name).join(', ')}{unassigned.length > 3 && '…'}</div>
                    </li>
                  )}
                  {flagged.length > 0 && (
                    <li className="px-1 pt-1">
                      <Link href="/schedule?check=1" className="link">{count(flagged.length, 'מפגש אחד מסומן', 'מפגשים מסומנים')} לבדיקה</Link>
                    </li>
                  )}
                </ul>
              )}
            </div>
          ) : myWeek.length > 0 ? (
            <div>
              <div className="mb-4 flex items-baseline justify-between">
                <h2 className="section-title">השבוע שלי</h2>
                {me.staffId && <Link href={`/teachers/${me.staffId}`} className="link text-sm">כל המערכת שלי</Link>}
              </div>
              <ul className="space-y-2">
                {SCHOOL_DAYS.map((dd) => {
                  const items = myWeek.filter((g) => g.day === dd);
                  if (!items.length) return null;
                  return (
                    <li key={dd} className={clsx('rounded-lg px-3.5 py-2.5 ring-1', dd === now.day ? 'bg-sun-100 ring-sun-400/50' : 'bg-white ring-mist-200')}>
                      <div className="flex items-baseline justify-between">
                        <b>יום {DAYS[dd]}</b>
                        <span className="text-[13px] text-ink-400">{count(items.length, 'מפגש אחד', 'מפגשים')}</span>
                      </div>
                      <div className="text-[13px] text-ink-500">{items.map((g) => `שעה ${g.hour} · ${g.subject}`).join(' · ')}</div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="section-title">השבוע</h2>
              <Link href="/insights" className="link text-sm">לתמונת המצב</Link>
            </div>
            <dl className="grid grid-cols-3 gap-2">
              {[
                [weeklyMeetings, 'מפגשים'],
                [w.students.filter((s) => s.status === 'active').length, 'תלמידים'],
                [w.staff.filter((s) => s.kind !== 'management').length, 'מורים'],
              ].map(([n, l]) => (
                <div key={String(l)} className="rounded-lg bg-white px-2 py-3 text-center ring-1 ring-mist-200">
                  <dt className="num text-[28px] text-teal-600">{n}</dt>
                  <dd className="mt-1 text-[13px] text-ink-500">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>
      </div>
    </>
  );
}
