import { redirect } from 'next/navigation';
import Link from 'next/link';
import clsx from 'clsx';
import PageHeader, { Empty } from '@/components/PageHeader';
import LogForm from '@/components/LogForm';
import { Modal } from '@/components/ui';
import { getWorld, getExceptions, getLogs } from '@/lib/data';
import { groupLessons } from '@/lib/group';
import { canEdit, requireStaffer } from '@/lib/auth';
import { DAYS, dayOfISO, hourTime, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'יומן' };

const shift = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export default async function LogPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const me = await requireStaffer();
  if (!canEdit(me.role)) redirect('/');
  const isMgr = me.role === 'manager';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? '') ? sp.date! : todayISO();
  const day = dayOfISO(date);
  const [{ lessons }, exceptions, logs] = await Promise.all([getWorld(), getExceptions(date, date), getLogs(date, date)]);

  const mineOnly = !isMgr && !!me.staffId;
  const todays = lessons
    .filter((l) => l.day === day && l.status === 'active')
    .filter((l) => !mineOnly || l.teacher_id === me.staffId || l.co_teacher_id === me.staffId);
  const groups = groupLessons(todays);
  const cancelled = new Set(exceptions.map((e) => e.lesson_id));
  const logOf = (id: string) => logs?.find((x) => x.lesson_id === id) ?? null;
  const reported = groups.filter((g) => logOf(g.lessons[0].id)).length;
  const monthStart = date.slice(0, 8) + '01';
  const [, m, d] = date.split('-');

  return (
    <>
      <PageHeader
        eyebrow="יומן שיעורים"
        title={`יום ${DAYS[day] ?? ''} · ${d}.${m}`}
        subtitle={groups.length ? `דווחו ${reported} מתוך ${groups.length} מפגשים${mineOnly ? ' שלך' : ''}` : undefined}
      >
        <div className="flex items-center gap-1">
          <Link href={`/log?date=${shift(date, -1)}`} className="btn-secondary">יום קודם</Link>
          <Link href={`/log?date=${shift(date, 1)}`} className="btn-secondary">יום הבא</Link>
          {date !== todayISO() && <Link href="/log" className="btn-quiet">היום</Link>}
        </div>
        {isMgr && <a href={`/api/export/log?from=${monthStart}&to=${date}`} className="btn-quiet">ייצוא החודש לאקסל</a>}
      </PageHeader>

      {groups.length === 0 ? (
        <Empty>אין מפגשים בחדר ביום הזה{mineOnly ? ' שמשובצים לך' : ''}.</Empty>
      ) : (
        <ol className="panel divide-y divide-mist-200 overflow-hidden">
          {groups.map((g) => {
            const lesson = g.lessons[0];
            const log = logOf(lesson.id);
            return (
              <li key={g.key} className={clsx('grid items-center gap-x-6 gap-y-2 px-4 py-4 sm:grid-cols-[72px_1fr_auto] sm:px-5', !log && 'bg-white', log?.happened && 'bg-teal-50/60', log && !log.happened && 'bg-sun-100/70')}>
                <div>
                  <div className="num text-2xl">{g.hour}</div>
                  <div className="text-[11px] text-ink-400" dir="ltr">{hourTime(g.hour)}</div>
                </div>
                <div className={clsx(g.lessons.every((l) => cancelled.has(l.id)) && 'opacity-50 line-through')}>
                  <div className="font-bold">{g.subject} <span className="font-normal text-ink-500">· {g.classes.join(' ')}</span></div>
                  <div className="text-[14px] text-ink-500">{[g.teacher, g.coTeacher].filter(Boolean).join(' ו')}</div>
                  {log && (
                    <div className={clsx('mt-1.5 text-[14px]', log.happened ? 'text-teal-700' : 'text-sun-700')}>
                      {log.happened ? 'התקיים' : `לא התקיים — ${log.reason}`}
                      {log.summary && <span className="text-ink-500"> · {log.summary.slice(0, 90)}{log.summary.length > 90 ? '…' : ''}</span>}
                    </div>
                  )}
                </div>
                <div>
                  <Modal title={`${g.subject} · שעה ${g.hour}`} trigger={<button className={log ? 'btn-secondary' : 'btn-accent'}>{log ? 'עדכון' : 'דיווח'}</button>}>
                    <LogForm lessonIds={g.lessons.map((l) => l.id)} date={date} current={log} />
                  </Modal>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
