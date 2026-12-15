'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import clsx from 'clsx';
import Logo from './Logo';
import { logout } from '@/app/login/actions';
import { ROLE_LABEL } from '@/lib/constants';

type Item = { href: string; label: string; roles?: string[] };

const PRIMARY: Item[] = [
  { href: '/', label: 'היום' },
  { href: '/schedule', label: 'מערכת' },
  { href: '/students', label: 'תלמידים' },
  { href: '/log', label: 'יומן', roles: ['manager', 'staff'] },
];
const SECONDARY: Item[] = [
  { href: '/tasks', label: 'משימות' },
  { href: '/materials', label: 'חומרים' },
  { href: '/documents', label: 'מסמכים' },
  { href: '/gallery', label: 'גלריה' },
  { href: '/admin', label: 'ניהול', roles: ['manager'] },
];

export default function Nav({ name, role }: { name: string; role: string }) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const allow = (i: Item) => !i.roles || i.roles.includes(role);
  const primary = PRIMARY.filter(allow);
  const secondary = SECONDARY.filter(allow);
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const inSecondary = secondary.some((i) => on(i.href));

  const sideLink = (i: Item) => (
    <Link
      key={i.href}
      href={i.href}
      className={clsx(
        'block border-r-2 py-1.5 pr-3 text-[15px] transition-colors',
        on(i.href) ? 'border-teal-500 font-bold text-ink-800' : 'border-transparent text-ink-500 hover:text-ink-800',
      )}
    >
      {i.label}
    </Link>
  );

  return (
    <>
      {/* Desktop: quiet sidebar */}
      <aside data-noprint className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-l border-mist-200 bg-white px-6 py-7 lg:flex">
        <Link href="/" aria-label="דף הבית"><Logo size="sm" /></Link>
        <nav className="mt-10 space-y-0.5">{primary.map(sideLink)}</nav>
        <div className="eyebrow mb-2 mt-8">משאבים</div>
        <nav className="space-y-0.5">{secondary.map(sideLink)}</nav>
        <div className="mt-auto border-t border-mist-200 pt-4 text-sm">
          <div className="font-semibold text-ink-800">{name}</div>
          <div className="text-ink-400">{ROLE_LABEL[role]}</div>
          <form action={logout}><button className="mt-2 text-ink-400 hover:text-ink-800">יציאה</button></form>
        </div>
      </aside>

      {/* Mobile: top bar + bottom tabs */}
      <header data-noprint className="sticky top-0 z-30 flex items-center justify-between border-b border-mist-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <Link href="/" aria-label="דף הבית"><Logo size="sm" /></Link>
        <form action={logout}><button className="text-sm text-ink-400">יציאה</button></form>
      </header>

      <nav
        data-noprint
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-mist-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {primary.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            onClick={() => setMore(false)}
            className={clsx('relative flex-1 py-3.5 text-center text-[15px]', on(i.href) && !more ? 'font-bold text-ink-800' : 'text-ink-400')}
          >
            {on(i.href) && !more && <span className="absolute inset-x-1/4 top-0 h-0.5 bg-teal-500" />}
            {i.label}
          </Link>
        ))}
        <button
          onClick={() => setMore((m) => !m)}
          className={clsx('relative flex-1 py-3.5 text-center text-[15px]', more || inSecondary ? 'font-bold text-ink-800' : 'text-ink-400')}
        >
          {(more || inSecondary) && <span className="absolute inset-x-1/4 top-0 h-0.5 bg-teal-500" />}
          עוד
        </button>
      </nav>

      {more && (
        <div className="fixed inset-0 z-20 lg:hidden" data-noprint onClick={() => setMore(false)}>
          <div className="absolute inset-0 bg-ink-900/30" />
          <div className="absolute inset-x-0 bottom-[calc(52px+env(safe-area-inset-bottom))] border-t border-mist-200 bg-white px-5 py-4">
            <div className="eyebrow mb-2">משאבים</div>
            <div className="grid grid-cols-2 gap-x-6">
              {secondary.map((i) => (
                <Link key={i.href} href={i.href} className={clsx('border-b border-mist-100 py-3 text-base', on(i.href) ? 'font-bold' : 'text-ink-600')}>
                  {i.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 text-sm text-ink-400">{name} · {ROLE_LABEL[role]}</div>
          </div>
        </div>
      )}
    </>
  );
}
