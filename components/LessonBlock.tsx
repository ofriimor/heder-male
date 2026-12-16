import Link from 'next/link';
import clsx from 'clsx';
import type { LessonGroup } from '@/lib/group';

/** One block in a timetable: a teacher + subject + the classes that come to the room. */
export default function LessonBlock({
  g,
  cancelled,
  showTeacher = true,
  showClasses = true,
  count,
  dense,
  mine,
  href,
}: {
  g: LessonGroup;
  cancelled?: boolean;
  showTeacher?: boolean;
  showClasses?: boolean;
  count?: boolean;
  dense?: boolean;
  mine?: boolean;
  href?: string;
}) {
  let body: React.ReactNode;
  if (g.status === 'released') {
    body = <div className="px-2.5 py-1.5 text-[13px] text-ink-400">משוחררים{g.classes.length > 0 && ` · ${g.classes.join(' ')}`}</div>;
  } else if (g.status === 'attention' && !g.teacher) {
    body = (
      <div className="rounded-md bg-sun-200 px-2.5 py-1.5 text-[13px] font-bold text-sun-700">
        אין מענה{g.classes.length > 0 && ` · ${g.classes.join(' ')}`}
      </div>
    );
  } else {
    const who = [g.teacher, g.coTeacher].filter(Boolean).join(' ו');
    body = (
      <div
        className={clsx(
          'rounded-md border-r-[3px] text-right transition-colors',
          cancelled || g.status === 'cancelled'
            ? 'border-mist-300 bg-mist-50 text-ink-300 line-through'
            : mine
              ? 'border-ink-800 bg-sun-100'
              : 'border-teal-500 bg-teal-50',
          dense ? 'px-2 py-1' : 'px-2.5 py-1.5',
          href && 'hover:brightness-[0.97]',
        )}
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className={clsx('font-bold leading-snug text-ink-800', dense ? 'text-[13px]' : 'text-[14px]')}>{g.subject}</span>
          {g.needsCheck && <span className="shrink-0 rounded-full bg-sun-200 px-1.5 text-[10px] font-bold leading-4 text-ink-800 ring-1 ring-sun-400/60">לבדיקה</span>}
        </div>
        <div className={clsx('leading-snug text-ink-500', dense ? 'text-[12px]' : 'text-[13px]')}>
          {showTeacher && who}
          {showTeacher && showClasses && g.classes.length > 0 && ' · '}
          {showClasses && g.classes.join(' ')}
          {count && g.studentIds.length > 0 && <span className="text-ink-400"> · {g.studentIds.length} תל׳</span>}
        </div>
      </div>
    );
  }
  return href ? <Link href={href} className="block">{body}</Link> : body;
}
