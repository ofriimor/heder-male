'use client';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { HOURS, nowInSchool } from '@/lib/constants';

type Slot = { n: number; room: number; mine: boolean };

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/**
 * The school day as one strip: every period, which ones have the room in use,
 * which are yours, and a live marker for "now". Updates on its own.
 */
export default function DayRibbon({ slots, live }: { slots: Slot[]; live: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(toMin(nowInSchool().time));
    tick();
    const id = setInterval(tick, 20_000);
    return () => clearInterval(id);
  }, []);

  const by = new Map(slots.map((s) => [s.n, s]));
  const cur = live && now != null ? HOURS.find((h) => now >= toMin(h.from) && now < toMin(h.to)) : undefined;
  const nextH = live && now != null && !cur ? HOURS.find((h) => toMin(h.from) > now) : undefined;
  const left = cur && now != null ? toMin(cur.to) - now : nextH && now != null ? toMin(nextH.from) - now : null;

  return (
    <div>
      <div className="flex items-end gap-1" dir="rtl" aria-label="מהלך היום">
        {HOURS.map((h) => {
          const s = by.get(h.n);
          const start = toMin(h.from);
          const end = toMin(h.to);
          const past = live && now != null && now >= end;
          const isCur = cur?.n === h.n;
          const pct = isCur && now != null ? Math.round(((now - start) / (end - start)) * 100) : 0;
          return (
            <div key={h.n} className="min-w-0 flex-1">
              <div className="mb-1.5 flex h-2 items-end justify-center">
                {s && s.room > 0 && <span className={clsx('h-1.5 w-1.5 rounded-full', s.mine ? 'bg-sun-200' : 'bg-teal-500')} title={`${s.room} קבוצות בחדר`} />}
              </div>
              <div className={clsx('relative h-2.5 overflow-hidden rounded-full', s?.mine ? 'ring-1 ring-sun-200' : '', past ? 'bg-white/45' : 'bg-white/10')}>
                {isCur && <div className="absolute inset-y-0 right-0 rounded-full bg-sun-200 transition-[width] duration-1000" style={{ width: `${pct}%` }} />}
              </div>
              <div className={clsx('mt-1.5 text-center text-[11px]', isCur ? 'font-bold text-sun-200' : 'text-mist-400')}>{h.n}</div>
            </div>
          );
        })}
      </div>
      {left != null && left > 0 && (
        <p className="mt-2 text-[13px] text-mist-300">
          {cur ? `שעה ${cur.n} מסתיימת בעוד ${left} דק׳` : nextH ? `שעה ${nextH.n} מתחילה בעוד ${left} דק׳` : ''}
        </p>
      )}
    </div>
  );
}
