'use client';
import { useEffect, useState } from 'react';
import { enablePasskey } from './Passkeys';
import { PASSKEY_FLAG, bioAvailable, bioName } from '@/lib/bio';

/** One quiet offer after a password sign-in: use Face ID next time. Shown once per device. */
export default function FaceIdPrompt() {
  const [show, setShow] = useState(false);
  const [name, setName] = useState('Face ID');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(PASSKEY_FLAG) || localStorage.getItem(PASSKEY_FLAG + '_no')) return;
    } catch {
      return;
    }
    bioAvailable().then((ok) => {
      if (!ok) return;
      setName(bioName());
      setShow(true);
    });
  }, []);

  if (!show) return null;
  const close = (key: string) => {
    try {
      localStorage.setItem(key, '1');
    } catch {}
    setShow(false);
  };
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink-800 px-5 py-4 text-white">
      <div>
        <div className="font-bold">להיכנס בפעם הבאה עם {name}?</div>
        <div className="text-[14px] text-mist-300">{msg ?? 'בלי סיסמה. הזיהוי נשאר בטלפון.'}</div>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={() => close(PASSKEY_FLAG + '_no')} className="rounded-lg px-3 py-2 text-[14px] text-mist-300">לא עכשיו</button>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const err = await enablePasskey();
            setBusy(false);
            if (!err || err === 'המכשיר הזה כבר מחובר') return close(PASSKEY_FLAG);
            if (err !== 'בוטל') setMsg(err);
          }}
          className="rounded-lg bg-sun-200 px-4 py-2 text-[14px] font-bold text-ink-900"
        >
          {busy ? 'רגע…' : 'הפעלה'}
        </button>
      </div>
    </div>
  );
}
