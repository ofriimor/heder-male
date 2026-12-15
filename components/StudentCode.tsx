'use client';
import { useState, useTransition } from 'react';
import { resetStudentCode } from '@/app/(app)/actions';

/** Generates a new personal code. Shown once; only its keyed hash is stored. */
export default function StudentCode({ id }: { id: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <button
        disabled={pending}
        className="btn-secondary"
        onClick={() => {
          if (!armed) return setArmed(true);
          start(async () => {
            const r = await resetStudentCode(id);
            setArmed(false);
            if (r?.value) setCode(r.value);
            else setErr(r?.error ?? 'שגיאה');
          });
        }}
      >
        {armed ? 'הקוד הקודם יפסיק לעבוד — לאישור לחצו שוב' : 'יצירת קוד כניסה'}
      </button>
      {code && (
        <div className="border border-teal-200 bg-teal-50 px-3 py-2">
          <div className="num text-3xl tracking-[0.2em] text-teal-700" dir="ltr">{code}</div>
          <div className="mt-1 text-[13px] text-ink-500">רשמו אותו עכשיו. הוא לא יוצג שוב.</div>
        </div>
      )}
      {err && <p className="text-[13px] text-[#b4372f]">{err}</p>}
    </div>
  );
}
