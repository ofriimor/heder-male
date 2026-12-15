'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import Brand from './Logo';
import Search, { type SearchIndex } from './Search';
import { logout } from '@/app/login/actions';
import { ROLE_LABEL } from '@/lib/constants';

type Item = { href: string; label: string; short?: string; roles?: string[] };

const ITEMS: Item[] = [
  { href: '/', label: 'היום' },
  { href: '/schedule', label: 'מערכת שעות', short: 'מערכת' },
  { href: '/teachers', label: 'מורים' },
  { href: '/students', label: 'תלמידים' },
  { href: '/log', label: 'יומן שיעורים', short: 'יומן', roles: ['manager', 'staff'] },
];
const ADMIN: Item = { href: '/admin', label: 'ניהול', roles: ['manager'] };

export default function Nav({ name, role, index }: { name: string; role: string; index: SearchIndex }) {
  const path = usePathname();
  const allow = (i: Item) => !i.roles || i.roles.includes(role);
  const items = ITEMS.filter(allow);
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <>
      {/* Desktop: dark rail — gives the app its colour and frame */}
      <aside data-noprint className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-ink-800 px-5 py-6 text-white lg:flex">
        <Link href="/" aria-label="דף הבית" className="mb-7"><Brand tone="light" /></Link>
        <Search index={index} variant="dark" />
        <nav className="mt-7 space-y-0.5">
          {items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              prefetch
              className={clsx(
                'relative block rounded-md px-3 py-2 text-[15px] transition-colors',
                on(i.href) ? 'bg-white/10 font-bold text-white' : 'text-mist-300 hover:bg-white/5 hover:text-white',
              )}
            >
              {on(i.href) && <span className="absolute inset-y-2 right-0 w-[3px] rounded-full bg-sun-200" />}
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-3 border-t border-white/10 pt-4 text-sm">
          {allow(ADMIN) && (
            <Link href="/admin" className={clsx('block', on('/admin') ? 'font-bold text-sun-200' : 'text-mist-300 hover:text-white')}>ניהול</Link>
          )}
          <Link href="/account" className="block text-mist-300 hover:text-white">
            <span className="font-semibold text-white">{name}</span>
            <span className="block text-[12px] text-mist-400">{ROLE_LABEL[role]} · החשבון שלי</span>
          </Link>
          <form action={logout}><button className="text-mist-400 hover:text-white">יציאה</button></form>
        </div>
      </aside>

      {/* Mobile: brand bar + search, and a bottom tab bar */}
      <header data-noprint className="sticky top-0 z-30 border-b border-ink-900 bg-ink-800 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden">
        <div className="mb-3 flex items-center justify-between">
          <Link href="/" aria-label="דף הבית"><Brand tone="light" sub={false} /></Link>
          <div className="flex items-center gap-4 text-sm text-mist-300">
            {allow(ADMIN) && <Link href="/admin" className={on('/admin') ? 'font-bold text-sun-200' : ''}>ניהול</Link>}
            <Link href="/account" className={on('/account') ? 'font-bold text-sun-200' : ''}>חשבון</Link>
          </div>
        </div>
        <Search index={index} variant="dark" />
      </header>

      <nav data-noprint className="fixed inset-x-0 bottom-0 z-30 flex border-t border-mist-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {items.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            prefetch
            className={clsx('relative flex-1 py-3.5 text-center text-[14px]', on(i.href) ? 'font-bold text-ink-800' : 'text-ink-400')}
          >
            {on(i.href) && <span className="absolute inset-x-[22%] top-0 h-[3px] rounded-b bg-teal-500" />}
            {i.short ?? i.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
