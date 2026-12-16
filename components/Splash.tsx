'use client';
import { useEffect, useState } from 'react';
import { Gershayim } from './Logo';
/* eslint-disable @next/next/no-img-element */

/**
 * Opening animation, once per browser session (tap to skip).
 * The two halves of the mark sweep in from both sides and click together, a light sheen runs across the mark,
 * the name drops in letter by letter, "מרחב למידה אחר" is underlined, then a short greeting.
 * The yellow screen rolls up like a blind into the yellow band at the top of the app.
 */
export default function Splash({ greeting }: { greeting: string }) {
  const [phase, setPhase] = useState<'off' | 'on' | 'out'>('off');

  useEffect(() => {
    try {
      if (sessionStorage.getItem('mila_splash')) return;
      sessionStorage.setItem('mila_splash', '1');
    } catch {
      /* private mode: show once per load */
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setPhase('on');
    const t = setTimeout(() => setPhase('out'), 2600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== 'out') return;
    const t = setTimeout(() => setPhase('off'), 750);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === 'off') return null;
  return (
    <div
      role="presentation"
      onClick={() => setPhase('out')}
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-sun-200 ${phase === 'out' ? 'splash-out' : ''}`}
    >
      <div className="splash-body flex flex-col items-center">
        <div className="splash-click relative h-40 w-40 sm:h-52 sm:w-52">
          <img src="/brand/mark-ink.png" alt="" className="splash-half-a absolute inset-0 h-full w-full" />
          <img src="/brand/mark-teal.png" alt="" className="splash-half-b absolute inset-0 h-full w-full" />
          <span aria-hidden className="splash-sheen absolute inset-0" />
        </div>

        <div className="mt-7 text-center">
          <div className="flex items-start justify-center font-display text-6xl text-ink-800 sm:text-7xl" aria-label='מל"א'>
            <span className="splash-letter inline-block" style={{ animationDelay: '.78s' }}>מ</span>
            <span className="splash-letter inline-block" style={{ animationDelay: '.85s' }}>ל</span>
            <span className="splash-gersh inline-flex" style={{ animationDelay: '1.05s' }}><Gershayim /></span>
            <span className="splash-letter inline-block" style={{ animationDelay: '.92s' }}>א</span>
          </div>
          <div className="splash-tag relative mx-auto mt-3 inline-block font-display text-2xl text-ink-800 sm:text-3xl">
            מרחב למידה אחר
            <span aria-hidden className="splash-underline absolute -bottom-1.5 right-0 h-[5px] w-full rounded-full bg-teal-500" />
          </div>
        </div>
      </div>

      <div className="splash-greet absolute inset-x-0 bottom-[14%] px-6 text-center font-display text-2xl text-ink-700">{greeting}</div>
    </div>
  );
}
