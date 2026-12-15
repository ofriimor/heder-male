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

/** Compact brand for headers: mark on a warm tile + wordmark. */
export default function Brand({ tone = 'dark', sub = true }: { tone?: 'dark' | 'light'; sub?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-sun-200">
        <Mark size={30} />
      </span>
      <span className="leading-none">
        <span className={clsx('block font-display text-[22px]', tone === 'dark' ? 'text-ink-800' : 'text-white')}>מל&quot;א</span>
        {sub && <span className={clsx('mt-1 block text-[11px] font-semibold', tone === 'dark' ? 'text-ink-400' : 'text-mist-400')}>מרחב למידה אחר</span>}
      </span>
    </span>
  );
}
