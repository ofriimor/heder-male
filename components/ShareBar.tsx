'use client';
import { useState } from 'react';

const MAX = 3200;

/** Print / WhatsApp / copy. `text` must never contain access codes or internal tracking notes. */
export default function ShareBar({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const body = text.length > MAX ? text.slice(0, MAX - 40) + '\n…(ההודעה קוצרה)' : text;
  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }
  return (
    <div data-noprint className="flex items-center gap-0.5 text-sm">
      <span className="eyebrow ml-2">שיתוף</span>
      <a href={`https://wa.me/?text=${encodeURIComponent(body)}`} target="_blank" rel="noopener noreferrer" className="btn-quiet">ווטסאפ</a>
      <span className="text-mist-300">·</span>
      <button onClick={copy} className="btn-quiet">{copied ? 'הועתק' : 'העתקה'}</button>
      <span className="text-mist-300">·</span>
      <button onClick={() => window.print()} className="btn-quiet">הדפסה</button>
    </div>
  );
}
