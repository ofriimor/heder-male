'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import Brand from './Logo';
import School from './School';
import Avatar from './Avatar';
import { logout } from '@/app/login/actions';
import { ROLE_LABEL } from '@/lib/constants';

type Item = { href: string; label: string; short?: string; roles?: string[]; desktopOnly?: boolean };

const ITEMS: Item[] = [
  { href: '/', label: 'היום' },
  { href: '/schedule', label: 'מערכת שעות', short: 'מערכת' },
  { href: '/teachers', label: 'מורים' },
  { href: '/students', label: 'תלמידים' },
  { href: '/log', label: 'יומן שיעורים', short: 'יומן', roles: ['manager', 'staff'] },
  { href: '/insights', label: 'תמונת מצב', desktopOnly: true },
];
const ADMIN: Item = { href: '/admin', label: 'ניהול', roles: ['manager'] };

export default function Nav({ name, role, photo }: { name: string; role: string; photo?: string }) {
  const path = usePathname();
  const allow = (i: Item) => !i.roles || i.roles.includes(role);
  const items = ITEMS.filter(allow);
  const on = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const tabs = items.filter((i) => !i.desktopOnly);
  const activeIndex = tabs.findIndex((i) => on(i.href));

  return (
    <>
      {/* Desktop: dark rail — gives the app its colour and frame */}
      <aside data-noprint className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-ink-800 px-5 py-6 text-white lg:flex">
        <Link href="/" aria-label="דף הבית" className="mb-7"><Brand tone="light" /></Link>
        <Link
          href="/ask"
          className={clsx(
            'ask-link flex items-center justify-between rounded-md border px-3 py-2 text-[14px] transition',
            on('/ask') ? 'border-sun-200 bg-sun-200 font-bold text-ink-900' : 'border-white/15 text-sun-200 hover:border-sun-200/60 hover:bg-white/5',
          )}
        >
          <span>שאלו את החדר</span>
          <span className={clsx('text-[12px]', on('/ask') ? 'text-ink-600' : 'text-mist-400')}>עוזר לצוות</span>
        </Link>
        <nav className="mt-6 space-y-0.5">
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
        <div className="mt-auto border-t border-white/10 pt-4">
          <School tone="light" className="mb-4 px-2" />
          <Link href="/account" className={clsx('flex items-center gap-3 rounded-lg p-2 transition', on('/account') ? 'bg-white/10' : 'hover:bg-white/5')}>
            <Avatar name={name} src={photo} size={36} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[14px] font-semibold text-white">{name}</span>
              <span className="block text-[12px] text-mist-400">{ROLE_LABEL[role]} · החשבון שלי</span>
            </span>
          </Link>
          <div className="mt-2 flex items-center gap-1 px-1 text-[13px]">
            {allow(ADMIN) && (
              <Link href="/admin" className={clsx('rounded-md px-2 py-1.5 transition', on('/admin') ? 'bg-white/10 font-bold text-sun-200' : 'text-mist-300 hover:bg-white/5 hover:text-white')}>ניהול</Link>
            )}
            <form action={logout} className="mr-auto"><button className="rounded-md px-2 py-1.5 text-mist-400 transition hover:bg-white/5 hover:text-white">יציאה</button></form>
          </div>
        </div>
      </aside>

      {/* Mobile: brand bar + search, and a bottom tab bar */}
      <header data-noprint className="sticky top-0 z-30 border-b border-ink-900 bg-ink-800 px-4 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="דף הבית"><Brand tone="light" sub={false} /></Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/ask"
              aria-label="שאלו את החדר"
              title="שאלו את החדר"
              className={clsx(
                'grid h-9 w-9 place-items-center rounded-full transition active:scale-95',
                on('/ask') ? 'bg-sun-200 text-ink-900' : 'bg-teal-500 text-white',
              )}
            >
              <ChatIcon />
            </Link>
            <UserMenu name={name} role={role} photo={photo} isAdmin={allow(ADMIN)} on={on} />
          </div>
        </div>
      </header>

      {/* Mobile: a floating dock in the brand blue; a yellow pill slides to the active tab */}
      <nav data-noprint className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+10px)] z-30 rounded-2xl bg-ink-800/95 p-1.5 shadow-[0_12px_32px_rgba(11,36,54,0.35)] backdrop-blur lg:hidden">
        <div className="relative flex">
          {activeIndex >= 0 && (
            <span
              aria-hidden
              className="dock-pill absolute inset-y-0 right-0 rounded-xl bg-sun-200"
              style={{ width: `${100 / tabs.length}%`, transform: `translateX(-${activeIndex * 100}%)` }}
            />
          )}
          {tabs.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              prefetch
              aria-current={on(i.href) ? 'page' : undefined}
              className={clsx('relative flex-1 rounded-xl py-2.5 text-center text-[14px] transition-colors active:scale-[.97]', on(i.href) ? 'font-bold text-ink-900' : 'text-mist-300')}
            >
              {i.short ?? i.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}

/** Mobile: one round initials button instead of loose text links. */
function UserMenu({ name, role, photo, isAdmin, on }: { name: string; role: string; photo?: string; isAdmin: boolean; on: (h: string) => boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('');
  const item = (href: string, label: string) => (
    <Link href={href} className={clsx('block rounded-md px-3 py-2.5 text-[15px]', on(href) ? 'bg-mist-100 font-bold text-ink-900' : 'text-ink-700 active:bg-mist-50')}>
      {label}
    </Link>
  );
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="תפריט חשבון"
        className={clsx(
          'grid h-9 w-9 place-items-center overflow-hidden rounded-full text-[13px] font-bold transition',
          open ? 'bg-sun-200 text-ink-900 ring-2 ring-sun-200' : 'bg-mist-200 text-ink-800',
        )}
      >
        {photo ? <Avatar name={name} src={photo} size={36} /> : initials}
      </button>
      {open && (
        <div className="menu-pop absolute left-0 top-[calc(100%+10px)] z-50 w-56 rounded-xl border border-mist-200 bg-white p-1.5 text-right shadow-[0_16px_40px_rgba(11,36,54,0.22)]">
          <div className="border-b border-mist-100 px-3 pb-2.5 pt-1.5">
            <div className="font-bold text-ink-900">{name}</div>
            <div className="text-[12px] text-ink-400">{ROLE_LABEL[role]}</div>
          </div>
          <div className="border-b border-mist-100 px-3 py-2.5">
            <School />
          </div>
          <div className="py-1">
            {item('/insights', 'תמונת מצב')}
            {isAdmin && item('/admin', 'ניהול')}
            {item('/account', 'החשבון שלי')}
          </div>
          <form action={logout} className="border-t border-mist-100 pt-1">
            <button className="block w-full rounded-md px-3 py-2.5 text-right text-[15px] text-[#b4372f] active:bg-mist-50">יציאה</button>
          </form>
        </div>
      )}
    </div>
  );
}

/** Speech bubble with three dots — the assistant. */
function ChatIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 3.5c-4.97 0-9 3.36-9 7.5 0 2.2 1.14 4.17 2.95 5.55L5.2 20.2a.5.5 0 0 0 .7.56l3.95-1.85c.68.13 1.4.2 2.15.2 4.97 0 9-3.36 9-7.5S16.97 3.5 12 3.5Z" fill="currentColor" />
      <circle cx="8.2" cy="11" r="1.25" fill="var(--dot, #00978d)" />
      <circle cx="12" cy="11" r="1.25" fill="var(--dot, #00978d)" />
      <circle cx="15.8" cy="11" r="1.25" fill="var(--dot, #00978d)" />
    </svg>
  );
}
