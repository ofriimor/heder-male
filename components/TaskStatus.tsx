'use client';
import { useTransition } from 'react';
import clsx from 'clsx';
import { setTaskStatus } from '@/app/(app)/actions';

/** A plain square checkbox — filled green when done. */
export default function TaskStatus({ id, status, disabled }: { id: string; status: string; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const done = status === 'done';
  return (
    <button
      role="checkbox"
      aria-checked={done}
      aria-label={done ? 'סימון כפתוחה' : 'סימון כבוצעה'}
      disabled={disabled || pending}
      onClick={() => start(async () => void (await setTaskStatus(id, done ? 'open' : 'done')))}
      className={clsx(
        'mt-1 h-[18px] w-[18px] shrink-0 border-2 transition-colors',
        done ? 'border-teal-500 bg-teal-500' : 'border-ink-300 bg-white hover:border-teal-500',
        pending && 'opacity-50',
      )}
    />
  );
}
