'use client';
import { useEffect, useRef, useState } from 'react';
import { Gershayim } from './Logo';
/* eslint-disable @next/next/no-img-element */

/**
 * Opening animation: when the app is opened, right after signing in, and when coming back after 20 minutes away. Tap to skip.
 * Rendered by the server so it covers the page from the very first paint (no flash of the app underneath);
 * a tiny script in <head> hides it before paint  when it was seen in the last 20 minutes.
 *
 * In: the two halves of the mark swing in and lock together, the name rises letter by letter.
 * Out: the mark softens out of focus, then the app slides in from the side, pushing the yellow screen away.
 */
/** Once per document: client-side navigations must not replay it. */
let playedThisLoad = false;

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
    // `replay` remounts the layer so its CSS animations start over. The first play must not:
    // the server-rendered splash is already animating, and remounting it would make it jump back.
    const play = (replay = false) => {
      document.documentElement.classList.remove('no-splash');
      document.documentElement.classList.add('splash-lock');
      if (replay) setRun((r) => r + 1);
      setPhase('on');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setPhase('out'), 2250);
    };
    // Play when the app is opened (a fresh load, not a reload) and right after signing in.
    let fromLogin = false;
    try {
      fromLogin = !!sessionStorage.getItem('mila_play');
      sessionStorage.removeItem('mila_play');
    } catch {}
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const fresh = !playedThisLoad && nav?.type !== 'reload';
    playedThisLoad = true;
    if (fresh || fromLogin) play();
    else setPhase('off');
    stamp();
    const onVis = () => {
      if (document.visibilityState === 'hidden') stamp();
      else if (Date.now() - last() >= AWAY) {
        play(true);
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
      const t1 = setTimeout(() => setPhase('off'), 1000);
      const t2 = setTimeout(() => html.classList.remove('app-reveal'), 1400);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [phase]);

  if (phase === 'off') return null;
  return (
    <div key={run} role="presentation" onClick={() => setPhase('out')} className={`splash fixed inset-0 z-[100] cursor-pointer overflow-hidden bg-sun-200 ${phase === 'out' ? 'splash-out' : ''}`}>
      {/* two brand shapes sweep in from the corners */}
      <span aria-hidden className="splash-shape-a absolute rounded-full bg-teal-500" />
      <span aria-hidden className="splash-shape-b absolute rounded-full bg-[#f9c1ce]" />
      <div className="splash-inner relative flex h-full flex-col items-center justify-center">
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
