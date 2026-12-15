'use client';
import { useState, useTransition } from 'react';
import { toggleSlotOff } from '@/app/(app)/actions';
import { DAYS, HOURS, SCHOOL_DAYS } from '@/lib/constants';

export default function SlotOffForm({ scope, refName, label, hidden }: { scope: string; refName: string; label: string; hidden: { day: number; hour: number }[] }) {
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(1);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const go = (d: number, h: number) =>
    start(async () => {
      const r = await toggleSlotOff(scope, refName, d, h);
      setErr(r?.error ?? null);
    });

  return (
    <div data-noprint className="mt-12 border-t border-mist-200 pt-6">
      <h2 className="mb-1">הסתרת שעה</h2>
      <p className="mb-3 text-[14px] text-ink-500">מסתיר משבצת מהמערכת של {label} בלי למחוק שיעורים. אפשר להחזיר בכל רגע.</p>
      <div className="flex flex-wrap items-end gap-2">
        <select value={day} onChange={(e) => setDay(+e.target.value)} className="input w-auto">
          {SCHOOL_DAYS.map((d) => <option key={d} value={d}>{DAYS[d]}</option>)}
        </select>
        <select value={hour} onChange={(e) => setHour(+e.target.value)} className="input w-auto">
          {HOURS.map((h) => <option key={h.n} value={h.n}>שעה {h.n}</option>)}
        </select>
        <button disabled={pending} onClick={() => go(day, hour)} className="btn-secondary">הסתרה / החזרה</button>
      </div>
      {hidden.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {hidden.map((h) => (
            <button key={`${h.day}-${h.hour}`} disabled={pending} onClick={() => go(h.day, h.hour)} className="pill-mute hover:bg-mist-200">
              {DAYS[h.day]} שעה {h.hour} · החזרה
            </button>
          ))}
        </div>
      )}
      {err && <p className="mt-2 text-[13px] text-[#b4372f]">{err}</p>}
    </div>
  );
}
