import Link from 'next/link';
import { DAY_LETTER, DAYS, HOURS, SCHOOL_DAYS } from '@/lib/constants';

/** Categorical order, validated for colour-blind separation (fixed order, never cycled). */
export const CAT = ['#00978d', '#d39500', '#4a6fc0', '#c4553d', '#8a5bb0'];
export const OTHER = '#a9b8bf';

type Slice = { label: string; value: number; color?: string; href?: string };

/** Donut with a legend that carries the numbers (identity never by colour alone). */
export function Donut({ data, total, unit, center }: { data: Slice[]; total?: number; unit: string; center?: string }) {
  const sum = total ?? data.reduce((a, d) => a + d.value, 0);
  const R = 70;
  const r = 46;
  let a0 = -Math.PI / 2;
  const arcs = data
    .filter((d) => d.value > 0)
    .map((d, i) => {
      const a1 = a0 + (d.value / Math.max(sum, 1)) * Math.PI * 2;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (rad: number, ang: number) => `${80 + rad * Math.cos(ang)} ${80 + rad * Math.sin(ang)}`;
      const full = a1 - a0 >= Math.PI * 2 - 1e-6;
      const path = full
        ? `M ${p(R, 0)} A ${R} ${R} 0 1 1 ${p(R, Math.PI)} A ${R} ${R} 0 1 1 ${p(R, 0)} M ${p(r, 0)} A ${r} ${r} 0 1 0 ${p(r, Math.PI)} A ${r} ${r} 0 1 0 ${p(r, 0)} Z`
        : `M ${p(R, a0)} A ${R} ${R} 0 ${large} 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 ${large} 0 ${p(r, a0)} Z`;
      a0 = a1;
      return { ...d, path, color: d.color ?? CAT[i] ?? OTHER };
    });
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <svg viewBox="0 0 160 160" className="donut h-40 w-40 shrink-0" role="img" aria-label={`${center ?? sum} ${unit}`}>
        {arcs.map((s) => (
          <path key={s.label} d={s.path} fill={s.color} stroke="#fff" strokeWidth={2} className="donut-slice">
            <title>{`${s.label}: ${s.value} ${unit} (${Math.round((s.value / sum) * 100)}%)`}</title>
          </path>
        ))}
        <text x="80" y="78" textAnchor="middle" className="fill-ink-800 font-display" fontSize="26">{center ?? sum}</text>
        <text x="80" y="98" textAnchor="middle" className="fill-ink-500" fontSize="11">{unit}</text>
      </svg>
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {arcs.map((s) => {
          const body = (
            <>
              <span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: s.color }} />
              <span className="min-w-0 flex-1 truncate text-ink-700">{s.label}</span>
              <span className="num text-[15px]">{s.value}</span>
              <span className="w-10 text-left text-[12px] text-ink-400">{Math.round((s.value / sum) * 100)}%</span>
            </>
          );
          return (
            <li key={s.label}>
              {s.href ? (
                <Link href={s.href} className="flex items-center gap-2.5 rounded px-1 py-0.5 text-[14px] hover:bg-mist-50">{body}</Link>
              ) : (
                <div className="flex items-center gap-2.5 px-1 py-0.5 text-[14px]">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Horizontal bars, one hue, value at the end. */
export function Bars({ data, unit, color = CAT[0] }: { data: { label: string; value: number; href?: string; sub?: string }[]; unit: string; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2" role="table" aria-label={unit}>
      {data.map((d, i) => {
        const Row = d.href ? Link : 'div';
        return (
          <Row key={d.label} href={d.href as string} role="row" className="group grid grid-cols-[minmax(6rem,9rem)_1fr_2.25rem] items-center gap-3 text-[14px]" title={`${d.label}: ${d.value} ${unit}`}>
            <span role="cell" className="truncate text-ink-600 group-hover:text-ink-900">
              {d.label}
              {d.sub && <span className="mr-1 text-[12px] text-ink-400">{d.sub}</span>}
            </span>
            <span role="cell" className="h-3.5 rounded-full bg-mist-100">
              <span className="bar-grow block h-full rounded-full transition-[filter] group-hover:brightness-90" style={{ width: `${(d.value / max) * 100}%`, background: color, animationDelay: `${i * 35}ms` }} />
            </span>
            <span role="cell" className="num text-left text-[15px]">{d.value}</span>
          </Row>
        );
      })}
    </div>
  );
}

/** Day × hour grid: one hue, light → dark by value, number in every filled cell. */
export function Heatmap({ value, unit, hrefOf }: { value: (d: number, h: number) => number; unit: string; hrefOf?: (d: number, h: number) => string }) {
  const all = SCHOOL_DAYS.flatMap((d) => HOURS.map((h) => ({ d, h: h.n, v: value(d, h.n) })));
  // Show hours up to the last one in use, so the grid fits a phone
  const last = Math.max(1, ...all.filter((c) => c.v).map((c) => c.h));
  const hours = HOURS.filter((h) => h.n <= last);
  const cells = all.filter((c) => c.h <= last);
  const max = Math.max(1, ...cells.map((c) => c.v));
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid min-w-full gap-1" style={{ gridTemplateColumns: `auto repeat(${hours.length}, minmax(1.9rem, 1fr))` }}>
        <span />
        {hours.map((h) => <span key={h.n} className="pb-1 text-center text-[12px] font-semibold text-ink-400">{h.n}</span>)}
        {SCHOOL_DAYS.map((d) => (
          <Row key={d} d={d} cells={cells.filter((c) => c.d === d)} max={max} unit={unit} hrefOf={hrefOf} />
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-[12px] text-ink-400">
        <span>פחות</span>
        {[0.15, 0.35, 0.55, 0.75, 1].map((o) => <span key={o} className="h-2.5 w-5 rounded-sm" style={{ background: `rgba(0,151,141,${o})` }} />)}
        <span>יותר {unit}</span>
      </div>
    </div>
  );
}

function Row({ d, cells, max, unit, hrefOf }: { d: number; cells: { d: number; h: number; v: number }[]; max: number; unit: string; hrefOf?: (d: number, h: number) => string }) {
  return (
    <>
      <span className="self-center pl-1.5 text-[13px] font-semibold text-ink-600">
        <span className="hidden sm:inline">{DAYS[d]}</span>
        <span className="sm:hidden">{DAY_LETTER[d]}</span>
      </span>
      {cells.map((c) => {
        const strong = c.v / max > 0.55;
        const style = c.v ? { background: `rgba(0,151,141,${0.15 + 0.85 * (c.v / max)})` } : undefined;
        const cls = `heat-cell grid h-10 sm:h-11 place-items-center rounded-md text-[13px] font-bold ${c.v ? (strong ? 'text-white' : 'text-ink-800') : 'bg-mist-50 text-transparent'}`;
        const label = `יום ${DAYS[d]}, שעה ${c.h}: ${c.v} ${unit}`;
        return hrefOf && c.v ? (
          <Link key={c.h} href={hrefOf(d, c.h)} className={cls} style={style} title={label}>{c.v}</Link>
        ) : (
          <span key={c.h} className={cls} style={style} title={label}>{c.v || ''}</span>
        );
      })}
    </>
  );
}
