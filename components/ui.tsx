'use client';
import { createContext, useActionState, useContext, useEffect, useState, useTransition } from 'react';
import clsx from 'clsx';
import type { Result } from '@/app/(app)/actions';

const ModalCtx = createContext<() => void>(() => {});

export function Modal({
  trigger,
  title,
  children,
  wide,
}: {
  trigger: React.ReactNode;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <span onClick={() => setOpen(true)} className="contents">{trigger}</span>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" data-noprint>
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label={title}
            className={clsx(
              'relative max-h-[92vh] w-full overflow-y-auto rounded-t-xl border border-mist-200 bg-white p-6 sm:rounded-xl',
              wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
            )}
          >
            <div className="mb-5 flex items-baseline justify-between gap-4 border-b border-mist-200 pb-3">
              <h2>{title}</h2>
              <button onClick={() => setOpen(false)} className="btn-quiet h-auto">סגירה</button>
            </div>
            <ModalCtx.Provider value={() => setOpen(false)}>{children}</ModalCtx.Provider>
          </div>
        </div>
      )}
    </>
  );
}

/** Form bound to a server action; closes the surrounding modal on success. */
export function ActionForm({
  action,
  children,
  submit = 'שמירה',
  className,
}: {
  action: (prev: Result, f: FormData) => Promise<Result>;
  children: React.ReactNode;
  submit?: string;
  className?: string;
}) {
  const close = useContext(ModalCtx);
  const [state, run, pending] = useActionState(async (prev: Result, f: FormData) => {
    const r = await action(prev, f);
    if (r?.ok) close();
    return r;
  }, null);
  return (
    <form action={run} className={clsx('space-y-3', className)}>
      {children}
      {state?.error && <p className="rounded border border-[#efc6c2] bg-[#fdf3f2] px-3 py-2 text-sm text-[#b4372f]">{state.error}</p>}
      <div className="pt-1"><button disabled={pending} className="btn-primary w-full">{pending ? 'שומר…' : submit}</button></div>
    </form>
  );
}

/** Two-step button: first click arms, second click runs. No browser dialogs. */
export function ConfirmButton({
  run,
  children,
  confirmText = 'בטוח? לחצו שוב',
  className = 'btn-danger',
}: {
  run: () => Promise<Result>;
  children: React.ReactNode;
  confirmText?: string;
  className?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={pending}
        className={className}
        onClick={() => {
          if (!armed) return setArmed(true);
          start(async () => {
            const r = await run();
            if (r?.error) setErr(r.error);
            setArmed(false);
          });
        }}
      >
        {armed ? confirmText : children}
      </button>
      {err && <span className="text-xs text-[#b4372f]">{err}</span>}
    </span>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function Select({
  name,
  options,
  defaultValue,
  empty,
}: {
  name: string;
  options: (string | string[])[];
  defaultValue?: string | null;
  empty?: string;
}) {
  const opts = options.map((o) => (Array.isArray(o) ? [o[0], o[1]] : [o, o])) as [string, string][];
  return (
    <select name={name} defaultValue={defaultValue ?? ''} className="input">
      {empty !== undefined && <option value="">{empty}</option>}
      {opts.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
}
