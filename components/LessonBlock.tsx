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
}: {
  g: LessonGroup;
  cancelled?: boolean;
  showTeacher?: boolean;
  showClasses?: boolean;
  count?: boolean;
  dense?: boolean;
}) {
  if (g.status === 'released') {
    return (
      <div className="px-2.5 py-1.5 text-[13px] text-ink-400">
        משוחררים{g.classes.length > 0 && ` · ${g.classes.join(' ')}`}
      </div>
    );
  }
  if (g.status === 'attention' && !g.teacher) {
    return (
      <div className="rounded bg-sun-100 px-2.5 py-1.5 text-[13px] font-semibold text-sun-700">
        אין מענה{g.classes.length > 0 && ` · ${g.classes.join(' ')}`}
      </div>
    );
  }
  const who = [g.teacher, g.coTeacher].filter(Boolean).join(' ו');
  return (
    <div
      className={clsx(
        'border-r-[3px] bg-white text-right',
        cancelled || g.status === 'cancelled' ? 'border-mist-300 text-ink-300 line-through' : 'border-teal-500',
        dense ? 'px-2 py-1' : 'px-2.5 py-1.5',
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className={clsx('font-bold leading-snug', dense ? 'text-[13px]' : 'text-[14px]')}>{g.subject}</span>
        {g.needsCheck && <span className="h-1.5 w-1.5 shrink-0 translate-y-[-2px] rounded-full bg-sun-400" title="לבדיקה" />}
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
