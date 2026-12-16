'use client';
import { useEffect, useRef, useState } from 'react';
import { Gershayim } from './Logo';
/* eslint-disable @next/next/no-img-element */

/**
 * Opening animation when the app is opened (again after 20 minutes away). Tap to skip.
 * Rendered by the server so it covers the page from the very first paint (no flash of the app underneath);
 * a tiny script in <head> hides it before paint  when it was seen in the last 20 minutes.
 *
 * In: the two halves of the mark swing in and lock together, the name rises letter by letter.
 * Out: the yellow screen slides up like a blind and the app rises into place beneath it.
 */
export default function Splash() {
  const [phase, setPhase] = useState<'on' | 'out' | 'off'>('on');
  const [run, setRun] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const AWAY = 20 * 60_000;
    const stamp = () => {
      try {
        localStorage.setItem('mila_splash_at', String(Date.now()));
      } catch {}
    };
    const last = () => {
      try {
        return Number(localStorage.getItem('mila_splash_at') ?? 0);
      } catch {
        return Date.now();
      }
    };
    const play = () => {
      document.documentElement.classList.remove('no-splash');
      document.documentElement.classList.add('splash-lock');
      setRun((r) => r + 1);
      setPhase('on');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setPhase('out'), 2250);
    };
    // Opened the app (or came back after 20 minutes away) → play; a plain reload doesn't.
    if (Date.now() - last() < AWAY) setPhase('off');
    else play();
    stamp();
    const onVis = () => {
      if (document.visibilityState === 'hidden') stamp();
      else if (Date.now() - last() >= AWAY) {
        play();
        stamp();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (phase === 'on') return;
    const html = document.documentElement;
    html.classList.remove('splash-lock');
    window.scrollTo(0, 0);
    if (phase === 'out') {
      html.classList.add('app-reveal');
      const t1 = setTimeout(() => setPhase('off'), 850);
      const t2 = setTimeout(() => html.classList.remove('app-reveal'), 1300);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [phase]);

  if (phase === 'off') return null;
  return (
    <div key={run} role="presentation" onClick={() => setPhase('out')} className={`splash fixed inset-0 z-[100] cursor-pointer overflow-hidden bg-sun-200 ${phase === 'out' ? 'splash-out' : ''}`}>
      <div className="splash-inner flex h-full flex-col items-center justify-center">
        <div className="splash-mark relative h-40 w-40 sm:h-52 sm:w-52">
          <img src="/brand/mark-ink.png" alt="" className="splash-half-a absolute inset-0 h-full w-full" />
          <img src="/brand/mark-teal.png" alt="" className="splash-half-b absolute inset-0 h-full w-full" />
        </div>
        <div className="mt-7 text-center">
          {/* each letter rises from behind an invisible baseline */}
          <div className="flex items-start justify-center overflow-hidden pb-1 font-display text-6xl leading-[1.15] text-ink-800 sm:text-7xl" aria-label='מל"א'>
            <span className="splash-letter inline-block" style={{ animationDelay: '.72s' }}>מ</span>
            <span className="splash-letter inline-block" style={{ animationDelay: '.8s' }}>ל</span>
            <span className="splash-gersh inline-flex" style={{ animationDelay: '1.02s' }}><Gershayim /></span>
            <span className="splash-letter inline-block" style={{ animationDelay: '.88s' }}>א</span>
          </div>
          <div className="splash-tag mt-2 text-xl font-medium text-ink-600 sm:text-2xl">מרחב למידה אחר</div>
        </div>
      </div>
    </div>
  );
}
