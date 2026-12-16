'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';

export type SearchIndex = {
  teachers: { id: string; name: string; info: string }[];
  students: { id: string; name: string; class: string }[];
  classes: string[];
};

type Hit = { href: string; label: string; kind: string; hint?: string };

const DAY_WORDS: [RegExp, number][] = [
  [/ראשון|יום א['׳]?(?![א-ת])/, 1],
  [/שני|יום ב['׳]?(?![א-ת])/, 2],
  [/שלישי|יום ג['׳]?(?![א-ת])/, 3],
  [/רביעי|יום ד['׳]?(?![א-ת])/, 4],
  [/חמישי|יום ה['׳]?(?![א-ת])/, 5],
];
const DAY_NAME = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי'];
const norm = (s: string) => s.replace(/["'׳״]/g, '').trim();

/** Private, instant search over people, classes and time slots. Runs entirely in the browser. */
export default function Search({ index, variant = 'light' }: { index: SearchIndex; variant?: 'light' | 'dark' }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/input|textarea|select/i.test((e.target as HTMLElement).tagName))) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const t = norm(q);
    if (!t) return [];
    const out: Hit[] = [];
    // Questions go to the assistant
    if (/^(מי|מה|מתי|איזה|איזו|אילו|כמה|למי|איפה|האם|באיזה|באיזו)\s|\?$/.test(q.trim()))
      out.push({ href: `/ask?q=${encodeURIComponent(q.trim())}`, label: q.trim(), kind: 'שאלה', hint: 'לשאול את החדר' });
    // Time questions: "עכשיו", "יום שני שעה 3", "רביעי 5"
    if (/עכשיו|כרגע/.test(t)) out.push({ href: '/schedule?lens=hour', label: 'מה לומדים עכשיו', kind: 'שעה' });
    const day = DAY_WORDS.find(([re]) => re.test(t))?.[1];
    const hour = Number(t.match(/(?:שעה\s*)?(\d)(?!\d)/)?.[1]);
    if (day && hour >= 1 && hour <= 9) out.push({ href: `/schedule?lens=hour&d=${day}&h=${hour}`, label: `יום ${DAY_NAME[day]}, שעה ${hour}`, kind: 'שעה', hint: 'מה כל כיתה לומדת' });
    else if (day) out.push({ href: `/schedule?day=${day}`, label: `יום ${DAY_NAME[day]} בחדר`, kind: 'יום' });

    const words = t.split(/\s+/).filter((w) => w.length > 1 && !/^(יום|שעה|של|מי|מה|עם)$/.test(w));
    const match = (name: string) => words.length > 0 && words.every((w) => norm(name).includes(w));
    for (const x of index.teachers) if (match(x.name)) out.push({ href: `/teachers/${x.id}`, label: x.name, kind: 'מורה', hint: x.info });
    for (const c of index.classes) if (words.some((w) => w === norm(c))) out.push({ href: `/schedule?lens=class&v=${encodeURIComponent(c)}`, label: `כיתה ${c}`, kind: 'כיתה' });
    for (const x of index.students) if (match(x.name)) out.push({ href: `/students/${x.id}`, label: x.name, kind: 'תלמיד/ה', hint: x.class });
    return out.slice(0, 8);
  }, [q, index]);

  useEffect(() => setSel(0), [q]);

  const go = (h: Hit) => {
    setOpen(false);
    setQ('');
    input.current?.blur();
    router.push(h.href);
  };

  return (
    <div className="relative">
      <input
        ref={input}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, hits.length - 1));
          else if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0));
          else if (e.key === 'Enter' && hits[sel]) go(hits[sel]);
          else if (e.key === 'Escape') input.current?.blur();
        }}
        placeholder="חיפוש או שאלה"
        aria-label="חיפוש"
        className={clsx(
          'h-10 w-full rounded-md px-3 text-[14px] outline-none transition',
          variant === 'dark'
            ? 'border border-white/15 bg-white/10 text-white placeholder:text-mist-400 focus:border-sun-200 focus:bg-white/15'
            : 'input',
        )}
      />
      {open && q && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-lg border border-mist-200 bg-white text-ink-800 shadow-[0_12px_32px_rgba(11,36,54,0.18)]">
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-[14px] text-ink-400">לא נמצא. נסו שם, כיתה (ח4) או &quot;יום שני שעה 3&quot;.</p>
          ) : (
            <ul>
              {hits.map((h, i) => (
                <li key={h.href + h.label}>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => go(h)}
                    onMouseEnter={() => setSel(i)}
                    className={clsx('flex w-full items-baseline justify-between gap-3 px-4 py-2.5 text-right', i === sel && 'bg-mist-100')}
                  >
                    <span>
                      <span className="font-semibold">{h.label}</span>
                      {h.hint && <span className="mr-2 text-[13px] text-ink-400">{h.hint}</span>}
                    </span>
                    <span className="text-[11px] font-bold tracking-label text-teal-600">{h.kind}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
