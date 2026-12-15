import Link from 'next/link';
import clsx from 'clsx';
import { Modal } from '@/components/ui';
import StaffForm from '@/components/StaffForm';
import { getWorld } from '@/lib/data';
import { teacherProfile } from '@/lib/insights';
import { requireStaffer } from '@/lib/auth';
import { DAY_LETTER } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'מורים' };

export default async function TeachersPage() {
  const me = await requireStaffer();
  const w = await getWorld();
  const rows = w.staff
    .map((t) => ({ t, p: teacherProfile(w, t) }))
    .sort((a, b) => b.p.slots - a.p.slots || a.t.name.localeCompare(b.t.name, 'he'));
  const totalSlots = rows.reduce((a, r) => a + r.p.slots, 0);

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">צוות החדר</div>
          <h1>מורים</h1>
          <p className="mt-1.5 text-[15px] text-ink-500">{rows.length} מורים · {totalSlots} שעות הוראה בחדר בשבוע</p>
        </div>
        {me.role === 'manager' && (
          <Modal title="מורה חדש/ה" trigger={<button className="btn-accent">הוספת מורה</button>}>
            <StaffForm />
          </Modal>
        )}
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ t, p }) => {
          const isMe = me.staffId === t.id;
          return (
            <Link
              key={t.id}
              href={`/teachers/${t.id}`}
              className={clsx('group rounded-xl border bg-white p-5 transition hover:-translate-y-px hover:shadow-[0_8px_24px_rgba(18,53,78,0.08)]', isMe ? 'border-ink-800' : 'border-mist-200')}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-display text-xl group-hover:text-teal-600">{t.name}</div>
                  <div className="mt-0.5 text-[14px] text-ink-500">{p.subjects.join(' · ') || 'אין מפגשים משובצים'}</div>
                </div>
                {isMe && <span className="pill bg-sun-200 text-ink-900">שלי</span>}
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-mist-100 pt-4 text-center">
                <div><dt className="num text-2xl text-teal-600">{p.slots}</dt><dd className="text-[12px] text-ink-400">שעות</dd></div>
                <div><dt className="num text-2xl">{p.classes.length}</dt><dd className="text-[12px] text-ink-400">כיתות</dd></div>
                <div><dt className="num text-2xl">{p.studentIds.length}</dt><dd className="text-[12px] text-ink-400">תלמידים</dd></div>
              </dl>
              {p.days.length > 0 && (
                <div className="mt-4 flex gap-1">
                  {[1, 2, 3, 4, 5].map((d) => (
                    <span key={d} className={clsx('flex-1 rounded py-1 text-center text-[11px] font-semibold', p.days.includes(d) ? 'bg-teal-50 text-teal-700' : 'bg-mist-50 text-ink-200')}>
                      {DAY_LETTER[d]}&apos;
                    </span>
                  ))}
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </>
  );
}
