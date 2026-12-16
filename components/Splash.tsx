'use client';
import { useEffect, useState } from 'react';
/* eslint-disable @next/next/no-img-element */

/**
 * Opening animation, once per browser session.
 * The two halves of the mark come together (two people, one space), the name rises,
 * then one useful line about right now — and the app is there.
 */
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
    const t1 = setTimeout(() => setPhase('out'), 2100);
    const t2 = setTimeout(() => setPhase('off'), 2600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (phase === 'off') return null;
  return (
    <div
      role="presentation"
      onClick={() => setPhase('off')}
      className={`fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-sun-200 ${phase === 'out' ? 'animate-out' : ''}`}
    >
      <div className="relative h-44 w-44 animate-settle sm:h-56 sm:w-56">
        <img src="/brand/mark-ink.png" alt="" className="absolute inset-0 h-full w-full animate-in-left" />
        <img src="/brand/mark-teal.png" alt="" className="absolute inset-0 h-full w-full animate-in-right" />
      </div>
      <div className="mt-6 text-center">
        <div className="animate-rise font-display text-5xl text-ink-800 [animation-delay:.55s]">מל&quot;א</div>
        <div className="mt-1 animate-rise text-[15px] font-semibold text-ink-600 [animation-delay:.7s]">מרחב למידה אחר</div>
      </div>
      <div className="absolute inset-x-0 bottom-[18%] animate-rise px-6 text-center [animation-delay:1.05s]">
        <div className="font-display text-2xl text-ink-800">{greeting}</div>
        {status && <div className="mt-1 text-[15px] text-ink-600">{status}</div>}
      </div>
    </div>
  );
}
