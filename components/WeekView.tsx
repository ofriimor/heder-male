'use client';
import { useState } from 'react';
import clsx from 'clsx';
import { DAYS, HOURS } from '@/lib/constants';

/**
 * Week timetable. Desktop: days × hours grid. Phone: one day at a time.
 * `cells` is keyed "day-hour"; rows with nothing in any day are dropped.
 */
export default function WeekView({
  days,
  cells,
  today,
  nowHour,
  emptyText = 'אין שיעורים',
  initialDay,
}: {
  days: number[];
  cells: Record<string, React.ReactNode>;
  today?: number;
  nowHour?: number | null;
  emptyText?: string;
  initialDay?: number;
}) {
  const [day, setDay] = useState(initialDay && days.includes(initialDay) ? initialDay : days.includes(today ?? 0) ? today! : days[0]);
  const used = HOURS.filter((h) => days.some((d) => cells[`${d}-${h.n}`] != null));
  const first = used[0]?.n ?? 1;
  const last = used[used.length - 1]?.n ?? 6;
  const rows = HOURS.filter((h) => h.n >= first && h.n <= last);

  return (
    <>
      {/* desktop */}
      <div className="hidden overflow-x-auto md:block print:block">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr>
              <th className="w-[92px]" />
              {days.map((d) => (
                <th key={d} className="pb-2 text-right font-display text-[15px] font-normal">
                  <span className={clsx(d === today ? 'rounded-md bg-sun-200 px-2 py-0.5 text-ink-900' : 'text-ink-800')}>{DAYS[d]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => (
              <tr key={h.n} className="border-t border-mist-200">
                <td className="py-2 pl-3 align-top">
                  <div className="num text-[17px]">{h.n}</div>
                  <div className="mt-0.5 text-[11px] text-ink-400" dir="ltr">{h.from}</div>
                </td>
                {days.map((d) => (
                  <td
                    key={d}
                    className={clsx('px-1 py-1.5 align-top', d === today && h.n === nowHour && 'bg-sun-50')}
                  >
                    <div className="space-y-1">{cells[`${d}-${h.n}`]}</div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* phone */}
      <div className="md:hidden print:hidden">
        <div className="seg mb-4 flex w-full">
          {days.map((d) => (
            <button key={d} onClick={() => setDay(d)} className={clsx('seg-item flex-1', d === day && 'seg-item-on')}>
              {DAYS[d]}
            </button>
          ))}
        </div>
        {rows.every((h) => cells[`${day}-${h.n}`] == null) ? (
          <p className="py-8 text-center text-ink-400">{emptyText}</p>
        ) : (
          <ol>
            {rows.map((h) => {
              const c = cells[`${day}-${h.n}`];
              if (c == null) return null;
              return (
                <li key={h.n} className={clsx('flex gap-4 border-t border-mist-200 py-3', day === today && h.n === nowHour && 'bg-sun-50')}>
                  <div className="w-14 shrink-0">
                    <div className="num text-xl">{h.n}</div>
                    <div className="text-[11px] text-ink-400" dir="ltr">{h.from}</div>
                  </div>
                  <div className="flex-1 space-y-1.5">{c}</div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </>
  );
}
