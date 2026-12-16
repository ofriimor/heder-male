import Link from 'next/link';
import clsx from 'clsx';
import PageHeader, { Empty } from '@/components/PageHeader';
import StudentForm from '@/components/StudentForm';
import Avatar from '@/components/Avatar';
import { Modal } from '@/components/ui';
import { getWorld } from '@/lib/data';
import { studentTeachers } from '@/lib/insights';
import { requireStaffer } from '@/lib/auth';
import { STUDENT_STATUS, sortClasses, gradeOf } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'תלמידים' };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ q?: string; g?: string; s?: string; st?: string }> }) {
  const sp = await searchParams;
  const me = await requireStaffer();
  const w = await getWorld();
  const { students, lessons } = w;
  const noq = sp.q === 'noq';

  const grades = [...new Set(students.map((s) => gradeOf(s.class)))].sort((a, b) => a.localeCompare(b, 'he'));
  let list = students;
  if (sp.g) list = list.filter((s) => gradeOf(s.class) === sp.g);
  if (sp.s) list = list.filter((s) => s.name.includes(sp.s!));
  if (sp.st) list = list.filter((s) => s.status === sp.st);
  else if (!noq) list = list.filter((s) => s.status !== 'inactive');
  if (noq) list = list.filter((s) => s.status === 'active' && !s.questionnaire_done);
  list = [...list].sort((a, b) => sortClasses(a.class, b.class) || a.name.localeCompare(b.name, 'he'));

  const slotsOf = (id: string) => new Set(lessons.filter((l) => l.status === 'active' && l.student_ids.includes(id)).map((l) => `${l.day}-${l.hour}`)).size;
  const classes = [...new Set(list.map((s) => s.class))];


  const filter = (label: string, href: string, on: boolean) => (
    <Link href={href} className={clsx('seg-item', on && 'seg-item-on')}>{label}</Link>
  );

  return (
    <>
      <PageHeader title={noq ? 'טרם מילאו שאלון' : 'תלמידים'} subtitle={`${list.length} תלמידים · ${classes.length} כיתות`}>
        {me.role === 'manager' && (
          <Modal title="תלמיד/ה חדש/ה" trigger={<button className="btn-accent">הוספת תלמיד/ה</button>}>
            <StudentForm />
          </Modal>
        )}
      </PageHeader>

      <div data-noprint className="mb-6 flex flex-wrap items-center gap-3">
        <form>
          <input name="s" defaultValue={sp.s} placeholder="חיפוש לפי שם" className="input w-56" />
        </form>
        <div className="seg">
          {filter('כל השכבות', '/students', !sp.g && !noq && !sp.st)}
          {grades.map((g) => filter(`שכבה ${g}`, `/students?g=${encodeURIComponent(g)}`, sp.g === g))}
        </div>
        <div className="seg">
          {(['active', 'candidate', 'review', 'woodwork_only', 'inactive'] as const)
            .filter((k) => students.some((s) => s.status === k))
            .map((k) => filter(`${STUDENT_STATUS[k]} (${students.filter((s) => s.status === k).length})`, `/students?st=${k}`, sp.st === k))}
        </div>
        {filter('ללא שאלון', '/students?q=noq', noq)}
      </div>

      {list.length === 0 ? (
        <Empty>לא נמצאו תלמידים.</Empty>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-mist-200 bg-mist-50">
                <th className="th">שם</th>
                <th className="th w-24">כיתה</th>
                <th className="th w-32">שעות בחדר</th>
                <th className="th hidden w-40 sm:table-cell">שאלון</th>
                <th className="th hidden md:table-cell">מורים בחדר</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s, i) => {
                const newClass = i === 0 || list[i - 1].class !== s.class;
                return (
                  <tr key={s.id} className={clsx('group', newClass ? 'border-t border-mist-300' : 'border-t border-mist-100')}>
                    <td className="td">
                      <Link href={`/students/${s.id}`} className="flex items-center gap-3 font-semibold group-hover:text-teal-600"><Avatar name={s.name} size={30} />{s.name}</Link>
                    </td>
                    <td className="td num text-base text-ink-600">{newClass ? s.class : ''}</td>
                    <td className="td">
                      <span className={slotsOf(s.id) ? 'num text-base text-teal-600' : 'text-[14px] text-sun-700'}>{slotsOf(s.id) || 'לא משובץ'}</span>
                    </td>
                    <td className="td hidden sm:table-cell">
                      {s.status !== 'active' ? (
                        <span className="pill-mute">{STUDENT_STATUS[s.status]}</span>
                      ) : s.questionnaire_done ? (
                        <span className="text-[14px] text-ink-400">מולא</span>
                      ) : (
                        <span className="pill-attn">טרם מולא</span>
                      )}
                    </td>
                    <td className="td hidden text-[14px] text-ink-500 md:table-cell">
                      {studentTeachers(w, s).map((t) => t.name).join(' · ')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
