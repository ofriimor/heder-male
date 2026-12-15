'use client';
import { useEffect, useState } from 'react';

export default function Notices({ items }: { items: { id: string; text: string }[] }) {
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    try {
      setHidden(JSON.parse(localStorage.getItem('mila_dismissed') ?? '[]'));
    } catch {
      /* storage unavailable */
    }
  }, []);
  const dismiss = (id: string) => {
    const next = [...hidden, id];
    setHidden(next);
    try {
      localStorage.setItem('mila_dismissed', JSON.stringify(next.slice(-100)));
    } catch {
      /* ignore */
    }
  };
  const shown = items.filter((i) => !hidden.includes(i.id));
  if (!shown.length) return null;
  return (
    <div className="mb-8 space-y-2">
      {shown.map((n) => (
        <div key={n.id} className="flex items-baseline gap-3 border-r-[3px] border-sun-400 bg-sun-100 px-4 py-3 text-[15px]">
          <span className="flex-1">{n.text}</span>
          <button onClick={() => dismiss(n.id)} className="text-[13px] text-ink-500 hover:text-ink-800">הבנתי</button>
        </div>
      ))}
    </div>
  );
}
