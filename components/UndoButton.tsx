'use client';
import { useState, useTransition } from 'react';
import { undoAudit } from '@/app/(app)/actions';

export default function UndoButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  return (
    <button disabled={pending || !!done} onClick={() => start(async () => setDone((await undoAudit(id))?.error ?? 'בוטל'))} className="text-[13px] text-teal-600 disabled:text-ink-300">
      {done ?? 'ביטול השינוי'}
    </button>
  );
}
