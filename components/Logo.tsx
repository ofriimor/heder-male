/* eslint-disable @next/next/no-img-element */
import clsx from 'clsx';

/** The room's mark (head + figure in a chair). Transparent PNG — always on a light surface. */
export function Mark({ size = 40, className }: { size?: number; className?: string }) {
  return <img src="/brand/mark-256.png" width={size} height={size} alt="" aria-hidden className={clsx('shrink-0 select-none', className)} draggable={false} />;
}

/** Full lockup: mark + מל״א + מרחב למידה אחר. */
export function Lockup({ width = 280, className }: { width?: number; className?: string }) {
  return (
    <img
      src="/brand/lockup.png"
      width={width}
      height={Math.round((width * 700) / 1490)}
      alt='מל"א · מרחב למידה אחר'
      className={clsx('select-none', className)}
      draggable={false}
    />
  );
}

/** The name, set with drawn gershayim: the font's own ״ is heavy, so two slim slanted strokes in the accent colour. */
export function Wordmark({ accent = 'teal', className }: { accent?: 'teal' | 'sun'; className?: string }) {
  return (
    <span className={clsx('wordmark', className)} aria-label='מל"א' role="img">
      <span aria-hidden>מל</span>
      <Gershayim accent={accent} />
      <span aria-hidden>א</span>
    </span>
  );
}
export function Gershayim({ accent = 'teal', className }: { accent?: 'teal' | 'sun'; className?: string }) {
  return (
    <span aria-hidden className={clsx('gershayim', accent === 'sun' ? 'text-sun-200' : 'text-teal-500', className)}>
      <i />
      <i />
    </span>
  );
}

/** Compact brand for headers: mark + wordmark (bare two-tone mark on dark, warm tile on light). */
export default function Brand({ tone = 'dark', sub = true }: { tone?: 'dark' | 'light'; sub?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      {tone === 'light' ? (
        /* On dark surfaces the mark stands on its own: head in warm yellow, figure in teal. */
        <img src="/brand/mark-light-256.png" width={42} height={42} alt="" aria-hidden className="shrink-0 select-none" draggable={false} />
      ) : (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sun-200">
          <Mark size={30} />
        </span>
      )}
      <span className="leading-none">
        <Wordmark accent={tone === 'dark' ? 'teal' : 'sun'} className={clsx('font-display text-[24px] leading-none', tone === 'dark' ? 'text-ink-800' : 'text-white')} />
        {sub && <span className={clsx('mt-1 block text-[11px] font-semibold', tone === 'dark' ? 'text-ink-400' : 'text-mist-400')}>מרחב למידה אחר</span>}
      </span>
    </span>
  );
}
