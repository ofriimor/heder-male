'use client';
import { useState } from 'react';
import clsx from 'clsx';
import { ActionForm, Field } from './ui';
import { saveLog } from '@/app/(app)/actions';
import { NOT_HAPPENED_REASONS } from '@/lib/constants';

/** One report covers every class in the group (same teacher, same hour). */
export default function LogForm({
  lessonIds,
  date,
  current,
}: {
  lessonIds: string[];
  date: string;
  current?: { happened: boolean; reason: string | null; summary: string | null } | null;
}) {
  const [happened, setHappened] = useState(current ? (current.happened ? 'yes' : 'no') : 'yes');
  const known = current?.reason && NOT_HAPPENED_REASONS.includes(current.reason);
  const [reason, setReason] = useState(current?.reason ? (known ? current.reason : 'other') : NOT_HAPPENED_REASONS[0]);
  const [len, setLen] = useState(current?.summary?.length ?? 0);

  return (
    <ActionForm action={saveLog}>
      {lessonIds.map((id) => <input key={id} type="hidden" name="lesson_id" value={id} />)}
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="happened" value={happened} />
      <div className="seg flex w-full">
        {[
          ['yes', 'התקיים'],
          ['no', 'לא התקיים'],
        ].map(([v, l]) => (
          <button key={v} type="button" onClick={() => setHappened(v)} className={clsx('seg-item flex-1 py-2', happened === v && 'seg-item-on')}>
            {l}
          </button>
        ))}
      </div>
      {happened === 'no' && (
        <>
          <Field label="סיבה">
            <select name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="input">
              {NOT_HAPPENED_REASONS.map((r) => <option key={r}>{r}</option>)}
              <option value="other">אחר</option>
            </select>
          </Field>
          {reason === 'other' && (
            <Field label="פירוט הסיבה"><input name="reason_other" defaultValue={known ? '' : current?.reason ?? ''} required className="input" /></Field>
          )}
        </>
      )}
      <Field label={`מה עשינו (${len}/4000)`}>
        <textarea name="summary" defaultValue={current?.summary ?? ''} maxLength={4000} rows={5} onChange={(e) => setLen(e.target.value.length)} className="input" />
      </Field>
    </ActionForm>
  );
}
