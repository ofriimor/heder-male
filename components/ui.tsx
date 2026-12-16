'use client';
import { createContext, useActionState, useContext, useEffect, useState, useTransition } from 'react';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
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
    const html = document.documentElement;
    html.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      html.style.overflow = '';
    };
  }, [open]);
  return (
    <>
      <span onClick={() => setOpen(true)} className="contents">{trigger}</span>
      {open &&
        // Rendered at the end of <body>: page entrance animations must not trap a fixed layer inside them.
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" data-noprint>
            <div className="sheet-backdrop absolute inset-0 bg-ink-900/45 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={title}
              className={clsx(
                'sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-[0_-12px_40px_rgba(11,36,54,0.25)] sm:max-h-[86dvh] sm:rounded-2xl sm:shadow-[0_24px_60px_rgba(11,36,54,0.3)]',
                wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
              )}
            >
              <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-mist-200 sm:hidden" aria-hidden />
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-mist-100 px-5 pb-3.5 pt-3 sm:px-6 sm:pt-5">
                <h2 className="text-[22px]">{title}</h2>
                <button onClick={() => setOpen(false)} aria-label="סגירה" className="grid h-9 w-9 place-items-center rounded-full bg-mist-100 text-[18px] leading-none text-ink-600 transition hover:bg-mist-200">
                  ×
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
                <ModalCtx.Provider value={() => setOpen(false)}>{children}</ModalCtx.Provider>
              </div>
            </div>
          </div>,
          document.body,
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
