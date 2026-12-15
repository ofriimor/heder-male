/** Instant feedback while a screen's data loads (also lets links prefetch the shell). */
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="טוען">
      <div className="mb-8 h-24 rounded-xl bg-mist-200/70" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-mist-200/50" />
        ))}
      </div>
    </div>
  );
}
