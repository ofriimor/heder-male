'use client';
import { useEffect, useState } from 'react';
import { Gershayim } from './Logo';
/* eslint-disable @next/next/no-img-element */

/**
 * Opening animation, once per browser session (tap to skip).
 * Rendered by the server so it covers the page from the very first paint (no flash of the app underneath);
 * a tiny script in <head> hides it before paint when it was already seen this session.
 *
 * In: the two halves of the mark swing in and lock together, the name rises letter by letter.
 * Out: the yellow screen opens like two doors — each door carries its half of the mark — revealing the app.
 */
export default function Splash() {
  const [phase, setPhase] = useState<'on' | 'out' | 'off'>('on');

  useEffect(() => {
    let seen = false;
    try {
      seen = !!sessionStorage.getItem('mila_splash');
      sessionStorage.setItem('mila_splash', '1');
    } catch {
      /* private mode */
    }
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setPhase('off');
    document.documentElement.classList.add('splash-lock');
    const t = setTimeout(() => setPhase('out'), 2250);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase === 'on') return;
    document.documentElement.classList.remove('splash-lock');
    window.scrollTo(0, 0);
    if (phase === 'out') {
      const t = setTimeout(() => setPhase('off'), 900);
      return () => clearTimeout(t);
    }
  }, [phase]);

  if (phase === 'off') return null;
  return (
    <div role="presentation" onClick={() => setPhase('out')} className={`splash fixed inset-0 z-[100] cursor-pointer overflow-hidden ${phase === 'out' ? 'splash-out' : ''}`}>
      {/* two doors */}
      <div className="splash-door-a absolute inset-y-0 left-0 w-[calc(50%+1px)] bg-sun-200" />
      <div className="splash-door-b absolute inset-y-0 right-0 w-[calc(50%+1px)] bg-sun-200" />

      <div className="relative flex h-full flex-col items-center justify-center">
        <div className="splash-mark relative h-40 w-40 sm:h-52 sm:w-52">
          <img src="/brand/mark-ink.png" alt="" className="splash-half-a absolute inset-0 h-full w-full" />
          <img src="/brand/mark-teal.png" alt="" className="splash-half-b absolute inset-0 h-full w-full" />
        </div>
        <div className="splash-words mt-7 text-center">
          <div className="flex items-start justify-center font-display text-6xl text-ink-800 sm:text-7xl" aria-label='מל"א'>
            <span className="splash-letter inline-block" style={{ animationDelay: '.7s' }}>מ</span>
            <span className="splash-letter inline-block" style={{ animationDelay: '.77s' }}>ל</span>
            <span className="splash-gersh inline-flex" style={{ animationDelay: '.98s' }}><Gershayim /></span>
            <span className="splash-letter inline-block" style={{ animationDelay: '.84s' }}>א</span>
          </div>
          <div className="splash-tag mt-3 text-xl font-medium text-ink-600 sm:text-2xl">מרחב למידה אחר</div>
        </div>
      </div>
    </div>
  );
}
