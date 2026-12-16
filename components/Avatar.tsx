import clsx from 'clsx';

const TONES = [
  'bg-teal-500 text-white',
  'bg-ink-800 text-sun-200',
  'bg-sun-200 text-ink-800',
  'bg-mist-400 text-ink-900',
  'bg-teal-100 text-teal-700',
  'bg-ink-100 text-ink-800',
];

/** Initials on a palette tone chosen from the name — stable, so a person always has the same colour. */
export default function Avatar({ name, size = 40, className, src }: { name: string; size?: number; className?: string; src?: string }) {
  const parts = name.trim().split(/\s+/);
  const initials = (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '');
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  if (src)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" width={size} height={size} className={clsx('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
    );
  return (
    <span
      aria-hidden
      className={clsx('inline-grid shrink-0 place-items-center rounded-full font-display leading-none', TONES[h % TONES.length], className)}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {initials}
    </span>
  );
}
