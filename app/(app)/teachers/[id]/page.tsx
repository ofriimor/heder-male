import { notFound } from 'next/navigation';
import Link from 'next/link';
import WeekView from '@/components/WeekView';
import LessonBlock from '@/components/LessonBlock';
import ShareBar from '@/components/ShareBar';
import StaffForm from '@/components/StaffForm';
import Avatar from '@/components/Avatar';
import { Modal, ConfirmButton } from '@/components/ui';
import { getWorld } from '@/lib/data';
import { teacherProfile } from '@/lib/insights';
import { requireStaffer } from '@/lib/auth';
import { deleteStaff } from '../../actions';
import { DAYS, SCHOOL_DAYS, hourTime, nowInSchool, sortClasses } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function TeacherPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireStaffer();
  const w = await getWorld();
  const t = w.staff.find((s) => s.id === id);
  if (!t) notFound();
  const p = teacherProfile(w, t);
  const now = nowInSchool();
  const isAdmin = me.role === 'manager';

  const cells: Record<string, React.ReactNode> = {};
  for (const g of p.groups) cells[`${g.day}-${g.hour}`] = <LessonBlock key={g.key} g={g} dense showTeacher={false} count />;

  // Students grouped by the group they come with (subject + classes)
  const studentsByGroup = new Map<string, { label: string; ids: Set<string> }>();
  for (const g of p.groups) {
    const key = `${g.subject}|${g.classes.join(' ')}`;
    const e = studentsByGroup.get(key) ?? { label: `${g.subject} · ${g.classes.join(' ')}`, ids: new Set<string>() };
    g.studentIds.forEach((x) => e.ids.add(x));
    studentsByGroup.set(key, e);
  }
  const groups = [...studentsByGroup.values()].filter((g) => g.ids.size);
  const studentById = new Map(w.students.map((s) => [s.id, s]));
  const share = [`*המערכת של ${t.name} בחדר מל"א*`, ...p.groups.map((g) => `• יום ${DAYS[g.day]}, שעה ${g.hour} (${hourTime(g.hour)}): ${g.subject} · ${g.classes.join(' ')}`)].join('\n');

  return (
    <>
      <Link href="/teachers" data-noprint className="mb-4 inline-block text-[15px] text-ink-400 hover:text-ink-800">→ כל המורים</Link>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={t.name} size={64} />
          <div>
          <div className="eyebrow mb-1">{t.role_title ?? 'מורה בחדר מל"א'}</div>
          <h1>{t.name}</h1>
          <p className="mt-2 flex flex-wrap gap-1.5">
            {p.subjects.map((s) => <span key={s} className="pill-room">{s}</span>)}
          </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-noprint>
          <ShareBar text={share} />
          {isAdmin && (
            <Modal title="עריכת פרטי מורה" trigger={<button className="btn-secondary">עריכה</button>}>
              <StaffForm s={t} />
            </Modal>
          )}
        </div>
      </header>

      <dl className="mb-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [p.slots, 'שעות בשבוע'],
          [p.classes.length, 'כיתות'],
          [p.studentIds.length, 'תלמידים'],
          [p.days.length, 'ימים בחדר'],
        ].map(([n, l]) => (
          <div key={String(l)} className="panel px-4 py-4">
            <dt className="num text-[32px] text-teal-600">{n}</dt>
            <dd className="mt-1 text-[14px] text-ink-500">{l}</dd>
          </div>
        ))}
      </dl>

      <section className="mb-12">
        <h2 className="section-title mb-4">המערכת השבועית</h2>
        <div className="panel p-2 sm:p-4">
          <WeekView days={SCHOOL_DAYS} cells={cells} today={now.day} nowHour={now.hour} />
        </div>
      </section>

      <section className="mb-12">
        <h2 className="section-title mb-4">התלמידים לפי קבוצה</h2>
        {groups.length === 0 ? (
          <p className="text-ink-400">אין תלמידים משויכים בשמם.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {groups.map((g) => (
              <div key={g.label} className="panel p-4">
                <div className="mb-2 font-bold">{g.label}</div>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[15px]">
                  {[...g.ids].map((x) => studentById.get(x)).filter(Boolean).sort((a, b) => sortClasses(a!.class, b!.class)).map((s) => (
                    <li key={s!.id}><Link href={`/students/${s!.id}`} className="hover:text-teal-600">{s!.name}</Link> <span className="text-ink-400">{s!.class}</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {isAdmin && (
        <div data-noprint className="border-t border-mist-200 pt-5">
          <ConfirmButton run={deleteStaff.bind(null, t.id)} confirmText="המפגשים שלו/ה יישארו בלי מורה — לחצו שוב">מחיקת המורה</ConfirmButton>
        </div>
      )}
    </>
  );
}
