import Link from 'next/link';
import { DAY_LETTER, DAYS, HOURS, SCHOOL_DAYS } from '@/lib/constants';

/**
 * Brand palette (Combination #119 + pink), in a fixed order that keeps neighbours apart for colour-blind readers.
 * The light tones (pink, yellow) never carry meaning alone: every chart prints its numbers next to the colour.
 */
export const BRAND = { ink: '#12354e', teal: '#00978d', pink: '#f9c1ce', steel: '#5d8ba3', sun: '#ffefae', mist: '#a5c8d1' };
export const CAT = [BRAND.ink, BRAND.teal, BRAND.pink, BRAND.steel, BRAND.sun];
export const OTHER = BRAND.mist;

/** Pale fills (site yellow, pink) get a hairline so they hold their edge on white. */
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) > 200;
};

type Slice = { label: string; value: number; color?: string; href?: string };

/**
 * Donut: one even ring on a quiet track, rounded slice ends, small gaps between slices.
 * The legend carries the numbers (identity is never by colour alone).
 */
export function Donut({ data, total, unit, center }: { data: Slice[]; total?: number; unit: string; center?: string }) {
  const sum = total ?? data.reduce((a, d) => a + d.value, 0);
  const R = 60;
  const W = 16;
  const C = 2 * Math.PI * R;
  const shown = data.filter((d) => d.value > 0).map((d, i) => ({ ...d, color: d.color ?? CAT[i] ?? OTHER }));
  const gap = shown.length > 1 ? 4 : 0;
  let acc = 0;
  const arcs = shown.map((s) => {
    const len = (s.value / Math.max(sum, 1)) * C;
    // round caps add W/2 at each end, so draw W + gap shorter and start W/2 + gap/2 later
    const dash = Math.max(0.001, len - W - gap);
    const offset = -(acc + W / 2 + gap / 2);
    acc += len;
    return { ...s, dash, offset };
  });
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <svg viewBox="0 0 160 160" className="donut h-40 w-40 shrink-0" role="img" aria-label={`${center ?? sum} ${unit}`}>
        <g transform="rotate(-90 80 80)">
          <circle cx="80" cy="80" r={R} fill="none" stroke="#eef3f5" strokeWidth={W} />
          {arcs.map((s) => (
            <circle
              key={s.label}
              cx="80"
              cy="80"
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={W}
              strokeLinecap={shown.length > 1 ? 'round' : 'butt'}
              strokeDasharray={`${s.dash} ${C}`}
              strokeDashoffset={s.offset}
              className="donut-slice"
            >
              <title>{`${s.label}: ${s.value} ${unit} (${Math.round((s.value / sum) * 100)}%)`}</title>
            </circle>
          ))}
        </g>
        <text x="80" y="80" textAnchor="middle" className="fill-ink-800 font-display" fontSize="28">{center ?? sum}</text>
        <text x="80" y="99" textAnchor="middle" className="fill-ink-500" fontSize="11">{unit}</text>
      </svg>
      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {arcs.map((s) => {
          const body = (
            <>
              <span className={`h-3 w-3 shrink-0 rounded-full ${isLight(s.color) ? 'ring-1 ring-inset ring-ink-800/15' : ''}`} style={{ background: s.color }} />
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

/** Sequential ramp between the two brand blues: light glaucous → dark Tyrian. */
const STOPS = [
  [220, 238, 242], // very light glaucous
  [111, 163, 181], // glaucous, deepened
  [18, 53, 78], // Tyrian blue
];
export const blueRamp = (f: number) => {
  const x = Math.min(1, Math.max(0, f)) * 2;
  const i = Math.min(1, Math.floor(x));
  const k = x - i;
  return `rgb(${STOPS[i].map((a, j) => Math.round(a + (STOPS[i + 1][j] - a) * k)).join(',')})`;
};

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
        {[0.1, 0.3, 0.5, 0.7, 0.95].map((o) => <span key={o} className="h-2.5 w-5 rounded-sm" style={{ background: blueRamp(o) }} />)}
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
        const strong = c.v / max > 0.45;
        const style = c.v ? { background: blueRamp(0.08 + 0.87 * (c.v / max)) } : undefined;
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
