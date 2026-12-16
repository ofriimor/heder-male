import { redirect } from 'next/navigation';
import { Modal } from '@/components/ui';
import { InviteForm, InviteRowView, UserRowView } from '@/components/AdminUsers';
import UndoButton from '@/components/UndoButton';
import ExcelImport from '@/components/ExcelImport';
import { getAudit, getInvites, getUsers, getWorld } from '@/lib/data';
import { getStaffer } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'ניהול' };

const TBL: Record<string, string> = {
  staff: 'מורים', students: 'תלמידים', timetable: 'מערכת כיתתית', lessons: 'מפגשים', lesson_exceptions: 'ביטולים',
  slot_off: 'שעות מוסתרות', lesson_log: 'יומן', track: 'תיעוד',
};
const OP: Record<string, string> = { INSERT: 'הוספה', UPDATE: 'עדכון', DELETE: 'מחיקה' };

export default async function AdminPage() {
  const me = await getStaffer();
  if (me?.role !== 'manager') redirect('/');
  const [w, users, audit, invites] = await Promise.all([getWorld(), getUsers(), getAudit(), getInvites()]);
  const nameOf = new Map(users.map((u) => [u.id, u.full_name]));
  const label = (r: Record<string, unknown> | null) => (r ? String(r.name ?? r.title ?? r.subject ?? r.class ?? '') : '');
  const admins = users.filter((u) => u.role === 'manager').length;

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">אדמין</div>
          <h1>ניהול</h1>
          <p className="mt-1.5 text-[15px] text-ink-500">{users.length} משתמשים · {admins} אדמינים</p>
        </div>
      </header>

      <section className="mb-14">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="section-title">משתמשים והרשאות</h2>
          <Modal title="הזמנת איש/אשת צוות" trigger={<button className="btn-accent">הזמנה בקוד</button>}>
            <InviteForm />
          </Modal>
        </div>
        <ul className="panel divide-y divide-mist-200">
          {users.map((u) => <UserRowView key={u.id} u={u} staff={w.staff} me={me.id} />)}
          {invites.map((i) => <InviteRowView key={i.id} id={i.id} role={i.role} expires={i.expires_at} />)}
        </ul>
        <p className="mt-3 text-[13px] text-ink-400">
          משתמש שמקושר למורה רואה את המפגשים שלו מסומנים, ואת התלמידים שלו ביומן. תלמידים נכנסים עם קוד אישי מכרטיס התלמיד.
        </p>
      </section>

      <section className="mb-14">
        <h2 className="section-title mb-2">עדכון המערכת מאקסל</h2>
        <p className="mb-4 max-w-2xl text-[15px] text-ink-500">
          מעלים את קובץ המערכות של החדר, רואים בדיוק מה ישתנה, ורק אז מאשרים. תלמידים, תיעוד וקודי כניסה נשמרים.
        </p>
        <ExcelImport />
      </section>

      <section>
        <h2 className="section-title mb-4">היסטוריית שינויים</h2>
        {audit.length === 0 ? (
          <p className="text-ink-400">אין עדיין שינויים.</p>
        ) : (
          <ul className="panel divide-y divide-mist-200 text-[15px]">
            {audit.map((a) => (
              <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5 sm:px-5">
                <span>
                  <b>{OP[a.op]}</b> · {TBL[a.tbl] ?? a.tbl} <span className="text-ink-500">{label(a.new_row ?? a.old_row)}</span>
                </span>
                <span className="flex items-baseline gap-4 text-[13px] text-ink-400">
                  <span>{(a.actor && nameOf.get(a.actor)) || 'מערכת'}</span>
                  <span>{new Date(a.at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                  {TBL[a.tbl] && <UndoButton id={a.id} />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
