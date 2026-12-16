export default function PageHeader({
  title,
  eyebrow,
  subtitle,
  lead,
  children,
}: {
  title: string;
  eyebrow?: string;
  subtitle?: React.ReactNode;
  lead?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="flex items-center gap-4">
        {lead}
        <div>
          {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
          <h1>{title}</h1>
          {subtitle && <div className="mt-1.5 text-[15px] text-ink-500">{subtitle}</div>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2" data-noprint>{children}</div>}
    </header>
  );
}

export function Section({ title, aside, children, className }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="section-title">{title}</h2>
        {aside && <div className="text-sm" data-noprint>{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="panel px-5 py-12 text-center text-[15px] text-ink-400">{children}</div>;
}
