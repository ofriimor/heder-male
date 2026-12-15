import clsx from 'clsx';

/**
 * The mark: the wordmark מל״א where the gershayim are replaced by two small
 * squares — one in the room's green, one in the warm accent — set slightly off
 * the grid. Two learners stepping out of the regular timetable into a different
 * space; also a nod to the two dots in the original logo.
 */
export function Mark({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return (
    <span
      className={clsx('inline-flex items-start font-display leading-none', tone === 'dark' ? 'text-ink-800' : 'text-white', className)}
      aria-label='מל"א'
      role="img"
    >
      <span aria-hidden>מל</span>
      <span aria-hidden className="relative mx-[0.04em] inline-block h-[0.5em] w-[0.34em]">
        <span className="absolute right-0 top-[0.06em] h-[0.17em] w-[0.17em] bg-teal-500" />
        <span className={clsx('absolute left-0 top-[0.2em] h-[0.17em] w-[0.17em]', tone === 'dark' ? 'bg-sun-400' : 'bg-sun-200')} />
      </span>
      <span aria-hidden>א</span>
    </span>
  );
}

export default function Logo({ size = 'md', tone = 'dark' }: { size?: 'sm' | 'md' | 'lg'; tone?: 'dark' | 'light' }) {
  const s = { sm: 'text-[26px]', md: 'text-[34px]', lg: 'text-[56px]' }[size];
  return (
    <span className="inline-flex flex-col items-start">
      <Mark className={s} tone={tone} />
      <span className={clsx('mt-1 font-sans font-semibold', size === 'lg' ? 'text-base' : 'text-[11px]', tone === 'dark' ? 'text-ink-400' : 'text-mist-300')}>
        מרחב למידה אחר
      </span>
    </span>
  );
}
