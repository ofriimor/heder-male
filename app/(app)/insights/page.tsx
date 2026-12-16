import Link from 'next/link';
import { BRAND, Bars, Donut, Heatmap, OTHER } from '@/components/Charts';
import { requireStaffer } from '@/lib/auth';
import { getWorld } from '@/lib/data';
import { groupLessons } from '@/lib/group';
import { cleanSubject, teacherProfile } from '@/lib/insights';
import { DAYS, SCHOOL_DAYS, STUDENT_STATUS, gradeOf } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'תמונת מצב' };

const STATUS_COLOR: Record<string, string> = { active: BRAND.teal, candidate: BRAND.sun, review: BRAND.steel, woodwork_only: BRAND.pink, inactive: OTHER };

export default async function InsightsPage() {
  await requireStaffer();
  const w = await getWorld();
  const active = groupLessons(w.lessons.filter((l) => l.status === 'active'));
  const slots = new Set(active.map((g) => `${g.day}-${g.hour}`)).size;
  const placed = new Set(active.flatMap((g) => g.studentIds));
  const activeStudents = w.students.filter((s) => s.status === 'active');

  // Room hours by subject: top five, the rest folded into "אחר"
  const bySubject = new Map<string, number>();
  for (const g of active) {
    const s = cleanSubject(g.subject) || 'אחר';
    bySubject.set(s, (bySubject.get(s) ?? 0) + 1);
  }
  const subj = [...bySubject].sort((a, b) => b[1] - a[1]);
  const subjData = [
    ...subj.slice(0, 5).map(([label, value]) => ({ label, value })),
    ...(subj.length > 5 ? [{ label: 'אחר', value: subj.slice(5).reduce((a, [, v]) => a + v, 0), color: OTHER }] : []),
  ];

  const statusData = Object.keys(STUDENT_STATUS)
    .map((k) => ({ label: STUDENT_STATUS[k], value: w.students.filter((s) => s.status === k).length, color: STATUS_COLOR[k], href: `/students?st=${k}` }))
    .filter((x) => x.value);

  const perDay = SCHOOL_DAYS.map((d) => {
    const gs = active.filter((g) => g.day === d);
    return { label: `יום ${DAYS[d]}`, value: new Set(gs.flatMap((g) => g.studentIds.map((s) => `${g.hour}-${s}`))).size, href: `/schedule?day=${d}` };
  });
  const teachers = w.staff
    .filter((s) => s.kind !== 'management')
    .map((s) => ({ s, p: teacherProfile(w, s) }))
    .filter((x) => x.p.slots)
    .sort((a, b) => b.p.slots - a.p.slots)
    .map((x) => ({ label: x.s.name, value: x.p.slots, href: `/teachers/${x.s.id}` }));
  const grades = [...new Set(activeStudents.map((s) => gradeOf(s.class)).filter((g) => /^[זחט]$/.test(g)))].sort((a, b) => a.localeCompare(b, 'he'));
  const byGrade = grades.map((g) => ({ label: `שכבה ${g}`, value: activeStudents.filter((s) => gradeOf(s.class) === g).length, href: `/students?g=${encodeURIComponent(g)}` }));

  const kpis = [
    { v: active.length, l: 'מפגשים בשבוע' },
    { v: slots, l: 'שעות שבהן החדר פעיל' },
    { v: activeStudents.length, l: 'תלמידים פעילים', sub: `${[...placed].filter((id) => activeStudents.some((s) => s.id === id)).length} משובצים` },
    { v: teachers.length, l: 'מורים מלמדים בחדר' },
  ];

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">נתונים</div>
          <h1>תמונת מצב</h1>
          <p className="mt-1.5 text-[15px] text-ink-500">איך השבוע בחדר מתחלק: לפי מקצוע, יום, שעה, מורה ותלמידים</p>
        </div>
        <Link href="/ask" className="btn-secondary">לשאול שאלה על הנתונים</Link>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.l} className="panel px-5 py-4">
            <div className="num text-4xl text-ink-800">{k.v}</div>
            <div className="mt-1.5 text-[14px] text-ink-500">{k.l}</div>
            {k.sub && <div className="text-[12px] text-teal-600">{k.sub}</div>}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="section-title mb-5">שעות בחדר לפי מקצוע</h2>
          <Donut data={subjData} unit="מפגשים" />
        </section>
        <section className="panel p-5">
          <h2 className="section-title mb-5">תלמידים לפי סטטוס</h2>
          <Donut data={statusData} unit="תלמידים" />
        </section>
      </div>

      <section className="panel mt-6 p-5">
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title">מתי החדר מלא</h2>
          <span className="text-[13px] text-ink-400">מספר התלמידים בחדר בכל שעה. לחיצה פותחת את השעה</span>
        </div>
        <Heatmap
          unit="תלמידים"
          value={(d, h) => new Set(active.filter((g) => g.day === d && g.hour === h).flatMap((g) => g.studentIds)).size}
          hrefOf={(d, h) => `/schedule?lens=hour&d=${d}&h=${h}`}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="panel p-5">
          <h2 className="section-title mb-5">שעות בחדר לפי מורה</h2>
          <Bars data={teachers} unit="שעות בשבוע" color={BRAND.teal} />
        </section>
        <div className="space-y-6">
          <section className="panel p-5">
            <h2 className="section-title mb-5">תלמידים בחדר לפי יום</h2>
            <Bars data={perDay} unit="שיבוצים" color={BRAND.ink} />
          </section>
          <section className="panel p-5">
            <h2 className="section-title mb-5">תלמידים פעילים לפי שכבה</h2>
            <Bars data={byGrade} unit="תלמידים" color={BRAND.pink} />
          </section>
        </div>
      </div>
    </>
  );
}
