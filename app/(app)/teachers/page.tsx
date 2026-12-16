import Link from 'next/link';
import clsx from 'clsx';
import { Modal } from '@/components/ui';
import StaffForm from '@/components/StaffForm';
import Avatar from '@/components/Avatar';
import { getWorld, photoOf } from '@/lib/data';
import { teacherProfile } from '@/lib/insights';
import { requireStaffer } from '@/lib/auth';
import { DAY_LETTER, count } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'מורים' };

export default async function TeachersPage() {
  const me = await requireStaffer();
  const w = await getWorld();
  const management = w.staff.filter((t) => t.kind === 'management');
  const rows = w.staff
    .filter((t) => t.kind !== 'management')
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
              className={clsx('group flex flex-col rounded-xl border bg-white px-5 py-4 transition hover:border-ink-300 hover:shadow-[0_8px_24px_rgba(18,53,78,0.08)]', isMe ? 'border-ink-800' : 'border-mist-200')}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-3">
                  <Avatar name={t.name} size={42} src={photoOf(t)} />
                  <span>
                    <span className="block font-display text-xl leading-tight group-hover:text-teal-600">{t.name}</span>
                    <span className="block text-[14px] text-ink-500">{p.subjects.join(' · ') || 'אין מפגשים משובצים'}</span>
                  </span>
                </span>
                {isMe ? <span className="pill bg-sun-200 text-ink-900">שלי</span> : <span className="num text-xl text-teal-600">{p.slots}<span className="mr-1 font-sans text-[12px] text-ink-400">ש׳</span></span>}
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-mist-100 pt-3">
                <span className="text-[13px] text-ink-500">{count(p.classes.length, 'כיתה אחת', 'כיתות')} · {count(p.studentIds.length, 'תלמיד אחד', 'תלמידים')}</span>
                <span className="flex gap-0.5" aria-label="ימים בחדר">
                  {[1, 2, 3, 4, 5].map((d) => (
                    <span key={d} className={clsx('grid h-6 w-6 place-items-center rounded text-[11px] font-bold', p.days.includes(d) ? 'bg-teal-500 text-white' : 'bg-mist-100 text-ink-300')}>
                      {DAY_LETTER[d]}
                    </span>
                  ))}
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {management.length > 0 && (
        <section className="mt-12">
          <h2 className="section-title mb-3">הנהלה ופיקוח</h2>
          <div className="panel divide-y divide-mist-100">
            {management.map((t) => (
              <div key={t.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3">
                <span className="font-display text-lg">{t.name}</span>
                <span className="text-[14px] text-ink-500">{[t.role_title, t.note].filter(Boolean).join(' · ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
