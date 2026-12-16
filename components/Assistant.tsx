'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import clsx from 'clsx';
import type { Answer } from '@/lib/assistant';
import { askRoom } from '@/app/(app)/ask/actions';
import { DAY_LETTER, HOURS, SCHOOL_DAYS } from '@/lib/constants';

type Turn = { q: string; a: Answer | null };

export default function Assistant({ first, suggestions }: { first: { q: string; a: Answer } | null; suggestions: string[] }) {
  const [turns, setTurns] = useState<Turn[]>(first ? [first] : []);
  const [q, setQ] = useState('');
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (turns.length > 1 || pending) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, pending]);

  const ask = (text: string) => {
    const question = text.trim();
    if (!question || pending) return;
    setQ('');
    setTurns((t) => [...t, { q: question, a: null }]);
    start(async () => {
      // This conversation only (gone on refresh): the previous question and everything asked so far
      const last = turns.at(-1);
      const ctx = { prev: last ? (last.a?.understood ?? last.q) : undefined, asked: turns.map((x) => x.a?.understood ?? x.q) };
      const a = await askRoom(question, ctx).catch(() => ({ text: 'משהו השתבש. נסו שוב.' }) as Answer);
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a } : x)));
    });
  };

  return (
    <div className="mx-auto max-w-3xl">
      {turns.length === 0 && (
        <div className="panel px-5 py-5">
          <div className="mb-3 text-[14px] font-semibold text-ink-500">אפשר להתחיל מאחת מאלה, ולהמשיך בשאלות קצרות כמו "ובשכבה ט?"</div>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button key={s} onClick={() => ask(s)} className="chip-q">{s}</button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-6">
        {turns.map((t, i) => (
          <div key={i} className="space-y-3">
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-ink-800 px-4 py-2.5 text-[15px] text-white">{t.q}</div>
            </div>
            {t.a ? <AnswerCard a={t.a} onAsk={ask} /> : <Thinking />}
          </div>
        ))}
      </div>
      <div ref={end} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-10 mt-6 lg:bottom-6"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-mist-300 bg-white p-1.5 shadow-[0_10px_30px_rgba(18,53,78,0.12)] focus-within:border-teal-500">
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="למשל: מי מלמד אנגלית בשכבה ח?"
            aria-label="שאלה"
            maxLength={300}
            className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-ink-300"
          />
          <button disabled={!q.trim() || pending} className="btn-accent h-11 rounded-xl px-5 disabled:opacity-40">שאלה</button>
        </div>
      </form>
    </div>
  );
}

function Thinking() {
  return (
    <div className="panel inline-flex items-center gap-1.5 px-4 py-3" aria-label="מחשב תשובה">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-2 w-2 animate-pulse2 rounded-full bg-teal-500" style={{ animationDelay: `${i * 0.18}s` }} />
      ))}
    </div>
  );
}

function AnswerCard({ a, onAsk }: { a: Answer; onAsk: (q: string) => void }) {
  const max = Math.max(1, ...(a.bars ?? []).map((b) => b.value));
  const gmax = Math.max(1, ...(a.grid ?? []).map((g) => g.value));
  return (
    <div className="answer panel overflow-hidden">
      <div className="border-r-[3px] border-teal-500 px-5 py-4">
        {a.understood && <p className="mb-1 text-[12px] text-ink-400">{a.understood}</p>}
        <p className="text-[16px] leading-relaxed text-ink-800">{a.text}</p>

        {a.rows && a.rows.length > 0 && (
          <ul className="reveal mt-3 divide-y divide-mist-100 rounded-lg border border-mist-200">
            {a.rows.slice(0, 14).map((r, i) => {
              const inner = (
                <>
                  <span className="font-semibold text-ink-800">{r.label}</span>
                  {r.detail && <span className="text-[13px] text-ink-500">{r.detail}</span>}
                </>
              );
              return (
                <li key={i}>
                  {r.href ? (
                    <Link href={r.href} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2.5 transition hover:bg-mist-50">{inner}</Link>
                  ) : (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3.5 py-2.5">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {a.bars && a.bars.length > 0 && (
          <div className="mt-4 space-y-1.5" role="table" aria-label={a.barUnit}>
            {a.bars.slice(0, 14).map((b, i) => {
              const Row = b.href ? Link : 'div';
              return (
                <Row key={i} href={b.href as string} role="row" className="group grid grid-cols-[8.5rem_1fr_2.5rem] items-center gap-3 text-[14px]">
                  <span role="cell" className="truncate text-ink-600 group-hover:text-ink-900">{b.label}</span>
                  <span role="cell" className="h-3 rounded-full bg-mist-100">
                    <span className="bar-grow block h-full rounded-full bg-teal-500" style={{ width: `${(b.value / max) * 100}%`, animationDelay: `${i * 40}ms` }} />
                  </span>
                  <span role="cell" className="num text-left text-[15px]">{b.value}</span>
                </Row>
              );
            })}
            {a.barUnit && <div className="pt-1 text-[12px] text-ink-400">{a.barUnit}</div>}
          </div>
        )}

        {a.grid && (
          <div className="mt-5">
            <div className="mb-1.5 text-[12px] font-semibold text-ink-500">מפגשים בחדר לפי יום ושעה</div>
            <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `1.5rem repeat(${HOURS.length}, minmax(1.4rem, 1.9rem))` }}>
              <span />
              {HOURS.map((h) => <span key={h.n} className="text-center text-[11px] text-ink-400">{h.n}</span>)}
              {SCHOOL_DAYS.map((d) => (
                <FragmentRow key={d} label={DAY_LETTER[d]} cells={HOURS.map((h) => a.grid!.find((g) => g.day === d && g.hour === h.n)?.value ?? 0)} max={gmax} />
              ))}
            </div>
          </div>
        )}

        {a.links && a.links.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {a.links.map((l) => <Link key={l.href} href={l.href} className="link text-[14px]">{l.label} ←</Link>)}
          </div>
        )}
      </div>
      {a.follow && a.follow.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-mist-100 bg-mist-50/60 px-5 py-3">
          {a.follow.map((f) => <button key={f} onClick={() => onAsk(f)} className="chip-q">{f}</button>)}
        </div>
      )}
    </div>
  );
}

function FragmentRow({ label, cells, max }: { label: string; cells: number[]; max: number }) {
  return (
    <>
      <span className="self-center text-[11px] font-bold text-ink-500">{label}</span>
      {cells.map((v, i) => (
        <span
          key={i}
          title={`${v} מפגשים`}
          className={clsx('aspect-square rounded-[4px]', v === 0 && 'bg-mist-100')}
          style={v ? { background: `rgba(0,151,141,${0.18 + 0.82 * (v / max)})` } : undefined}
        />
      ))}
    </>
  );
}
