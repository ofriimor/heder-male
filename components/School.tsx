/* eslint-disable @next/next/no-img-element */
import clsx from 'clsx';
import { SCHOOL, schoolYear } from '@/lib/constants';

/** The school's own emblem, name and the Hebrew school year — one quiet line of context. */
export default function School({ tone = 'dark', className }: { tone?: 'dark' | 'light'; className?: string }) {
  const light = tone === 'light';
  return (
    <div className={clsx('flex items-center gap-3', className)}>
      <img
        src={light ? '/brand/school-light.svg' : '/brand/school-ink.svg'}
        alt={`סמל בית הספר ${SCHOOL.name}`}
        width={48}
        height={40}
        className={clsx('h-10 w-12 shrink-0 select-none', light && 'opacity-90')}
        draggable={false}
      />
      <div className="min-w-0 leading-tight">
        <div className={clsx('text-[14px] font-bold', light ? 'text-white' : 'text-ink-800')}>בית ספר {SCHOOL.name}</div>
        <div className={clsx('mt-0.5 text-[12px]', light ? 'text-mist-400' : 'text-ink-500')}>
          {SCHOOL.kind} · {SCHOOL.town}
        </div>
        <div className={clsx('mt-0.5 text-[12px] font-semibold', light ? 'text-sun-200' : 'text-teal-600')}>שנת הלימודים {schoolYear()}</div>
      </div>
    </div>
  );
}
