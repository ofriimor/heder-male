'use client';

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <h1>משהו השתבש</h1>
      <p className="mt-3 text-ink-500">{error.message || 'נסו לרענן את העמוד.'}</p>
      <button onClick={reset} className="btn-primary mt-6">ניסיון נוסף</button>
    </div>
  );
}
