'use client';
import { useEffect, useState, useTransition } from 'react';
import { startRegistration } from '@simplewebauthn/browser';
import { passkeyList, passkeyRegisterOptions, passkeyRegisterVerify, passkeyRemove } from '@/lib/passkeys';
import { PASSKEY_FLAG, bioAvailable, bioName, deviceName } from '@/lib/bio';

type Row = { id: string; device: string | null; created_at: string; last_used_at: string | null };

export async function enablePasskey(): Promise<string | null> {
  try {
    const optionsJSON = await passkeyRegisterOptions();
    const res = await startRegistration({ optionsJSON });
    const r = await passkeyRegisterVerify(res, deviceName());
    if (r.error) return r.error;
    try {
      localStorage.setItem(PASSKEY_FLAG, '1');
    } catch {}
    return null;
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === 'NotAllowedError' || name === 'AbortError') return 'בוטל';
    if (name === 'InvalidStateError') return 'המכשיר הזה כבר מחובר';
    return 'לא הצלחנו להפעיל. נסו שוב.';
  }
}

/** Account screen: turn on Face ID for this device, see and remove connected devices. */
export default function Passkeys() {
  const [rows, setRows] = useState<Row[]>([]);
  const [can, setCan] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [name, setName] = useState('Face ID');

  const load = () => passkeyList().then((r) => setRows(r as Row[]));
  useEffect(() => {
    setName(bioName());
    bioAvailable().then(setCan);
    load();
  }, []);

  return (
    <div className="space-y-3">
      {rows.length > 0 && (
        <ul className="panel divide-y divide-mist-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-[15px]">
              <span>
                <b>{r.device || 'מכשיר'}</b>
                <span className="mr-2 text-[13px] text-ink-400">
                  {r.last_used_at ? `כניסה אחרונה ${new Date(r.last_used_at).toLocaleDateString('he-IL')}` : `נוסף ${new Date(r.created_at).toLocaleDateString('he-IL')}`}
                </span>
              </span>
              <button
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    await passkeyRemove(r.id);
                    await load();
                  })
                }
                className="text-[14px] text-ink-400 hover:text-[#b4372f]"
              >
                הסרה
              </button>
            </li>
          ))}
        </ul>
      )}
      {can ? (
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              setMsg(null);
              const err = await enablePasskey();
              if (err) setMsg(err === 'בוטל' ? null : err);
              else {
                setMsg(`מעכשיו אפשר להיכנס מהמכשיר הזה עם ${name}`);
                await load();
              }
            })
          }
          className="btn-accent"
        >
          {pending ? 'רגע…' : `הפעלת כניסה עם ${name} במכשיר הזה`}
        </button>
      ) : (
        <p className="text-[14px] text-ink-500">המכשיר או הדפדפן הזה לא תומכים בכניסה ביומטרית.</p>
      )}
      {msg && <p className="text-[14px] text-teal-700">{msg}</p>}
    </div>
  );
}
