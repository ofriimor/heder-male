'use client';
import { useEffect, useState } from 'react';
import { Gershayim } from './Logo';
/* eslint-disable @next/next/no-img-element */

/**
 * Opening animation, once per browser session (tap to skip).
 * 1. Two halves of the mark swing in and lock together — two people, one space.
 * 2. At the moment they meet, two rings ripple out from the mark.
 * 3. The name rises letter by letter, the tagline tracks in, then one useful line about right now.
 * 4. The yellow screen rolls up like a blind and becomes the yellow band at the top of the app.
 */
const NAME = ['מ', 'ל', '״', 'א'];

export default function Splash({ greeting, status }: { greeting: string; status: string }) {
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
    const t1 = setTimeout(() => setPhase('out'), 2500);
    const t2 = setTimeout(() => setPhase('off'), 3250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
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
      className={`splash fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-sun-200 ${phase === 'out' ? 'splash-out' : ''}`}
    >
      {/* soft light behind the mark */}
      <div aria-hidden className="splash-glow absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-[62%] rounded-full" />

      <div className="splash-body relative flex flex-col items-center">
        <div className="relative h-40 w-40 sm:h-52 sm:w-52">
          <span aria-hidden className="splash-ring absolute inset-0 rounded-full border-2 border-teal-500" />
          <span aria-hidden className="splash-ring splash-ring-2 absolute inset-0 rounded-full border border-ink-800" />
          <div className="splash-lock relative h-full w-full">
            <img src="/brand/mark-ink.png" alt="" className="splash-half-a absolute inset-0 h-full w-full" />
            <img src="/brand/mark-teal.png" alt="" className="splash-half-b absolute inset-0 h-full w-full" />
          </div>
        </div>

        <div className="mt-7 text-center">
          <div className="flex items-start justify-center font-display text-5xl text-ink-800 sm:text-6xl" aria-label='מל"א'>
            {NAME.map((ch, i) => (
              <span key={i} className="splash-letter inline-flex" style={{ animationDelay: `${0.72 + i * 0.07}s` }}>
                {ch === '״' ? <Gershayim /> : ch}
              </span>
            ))}
          </div>
          <div className="splash-track mt-2 text-[15px] font-semibold text-ink-600">מרחב למידה אחר</div>
        </div>
      </div>

      <div className="splash-greet absolute inset-x-0 bottom-[15%] px-6 text-center">
        <div className="font-display text-2xl text-ink-800">{greeting}</div>
        {status && <div className="mt-1 text-[15px] text-ink-600">{status}</div>}
      </div>

      <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-ink-800/10">
        <div className="splash-progress h-full bg-teal-500" />
      </div>
    </div>
  );
}
