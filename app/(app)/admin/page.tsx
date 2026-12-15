import { redirect } from 'next/navigation';
import PageHeader from '@/components/PageHeader';
import { Modal, ConfirmButton } from '@/components/ui';
import { InviteForm, StaffForm, UserRow, UndoButton } from '@/components/AdminClient';
import { createAdmin, createClient } from '@/lib/supabase/server';
import { getStaff } from '@/lib/data';
import { getStaffer } from '@/lib/auth';
import { deleteStaff, removeUser } from '../actions';

export const dynamic = 'force-dynamic';

const TBL: Record<string, string> = {
  staff: 'צוות', students: 'תלמידים', timetable: 'מערכת כיתתית', lessons: 'שיעורים', lesson_exceptions: 'ביטולים',
  slot_off: 'שעות מוסתרות', lesson_log: 'יומן', track: 'תיעוד', tasks: 'משימות', platforms: 'פלטפורמות',
  materials: 'חומרים', documents: 'מסמכים', media: 'גלריה',
};
const OP: Record<string, string> = { INSERT: 'הוספה', UPDATE: 'עדכון', DELETE: 'מחיקה' };

export default async function AdminPage() {
  const me = await getStaffer();
  if (me?.role !== 'manager') redirect('/');
  const sb = await createClient();
  const admin = createAdmin();
  const [staff, { data: profiles }, { data: authUsers }, { data: audit }] = await Promise.all([
    getStaff(),
    sb.from('profiles').select('id, full_name, role, staff_id').order('full_name'),
    admin.auth.admin.listUsers({ perPage: 200 }),
    sb.from('audit_log').select('id, at, actor, tbl, op, new_row, old_row').order('id', { ascending: false }).limit(40),
  ]);
  const emailOf = new Map((authUsers?.users ?? []).map((u) => [u.id, u.email ?? '']));
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const users = (profiles ?? []).map((p) => ({ ...p, email: emailOf.get(p.id) ?? '' }));

  const label = (r: Record<string, unknown> | null) => (r ? String(r.name ?? r.title ?? r.subject ?? r.class ?? '') : '');

  return (
    <>
      <PageHeader title="ניהול">
        <a href="/api/export/backup" className="btn-secondary">הורדת גיבוי מלא</a>
      </PageHeader>

      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2>משתמשים והרשאות</h2>
            <Modal title="הזמנת משתמש/ת" trigger={<button className="link text-sm">הזמנה</button>}><InviteForm /></Modal>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-mist-300"><th className="th">משתמש/ת</th><th className="th">הרשאה</th><th className="th">איש צוות</th></tr></thead>
              <tbody>{users.map((u) => <UserRow key={u.id} u={u} staff={staff} />)}</tbody>
            </table>
          </div>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-ink-400">הסרת משתמש/ת</summary>
            <ul className="mt-2 space-y-1">
              {users.filter((u) => u.id !== me.id).map((u) => (
                <li key={u.id} className="flex items-center justify-between">
                  <span>{u.full_name || u.email}</span>
                  <ConfirmButton className="text-[13px] text-ink-400 hover:text-[#b4372f]" run={removeUser.bind(null, u.id)}>הסרה</ConfirmButton>
                </li>
              ))}
            </ul>
          </details>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2>צוות החדר</h2>
            <Modal title="איש/אשת צוות" trigger={<button className="link text-sm">הוספה</button>}><StaffForm /></Modal>
          </div>
          <ul className="divide-y divide-mist-200">
            {staff.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <span className="font-medium">{s.name}</span>
                  {s.role_title && <span className="text-ink-400"> · {s.role_title}</span>}
                  {s.is_lead && <span className="pill-room mr-2">מוביל/ה</span>}
                </span>
                <span className="flex gap-3">
                  <Modal title="עריכה" trigger={<button className="text-[13px] text-ink-400 hover:text-ink-800">עריכה</button>}><StaffForm s={s} /></Modal>
                  <ConfirmButton className="text-[13px] text-ink-400 hover:text-[#b4372f]" run={deleteStaff.bind(null, s.id)}>מחיקה</ConfirmButton>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-3">היסטוריית שינויים</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-mist-300"><th className="th">מתי</th><th className="th">מי</th><th className="th">מה</th><th className="th">פריט</th><th className="th" /></tr></thead>
              <tbody>
                {(audit ?? []).map((a) => (
                  <tr key={a.id} className="border-b border-mist-100 last:border-0">
                    <td className="td text-xs text-ink-500">{new Date(a.at).toLocaleString('he-IL', { timeZone: 'Asia/Jerusalem' })}</td>
                    <td className="td">{(a.actor && nameOf.get(a.actor)) || 'מערכת'}</td>
                    <td className="td">{OP[a.op]} · {TBL[a.tbl] ?? a.tbl}</td>
                    <td className="td">{label(a.new_row ?? a.old_row)}</td>
                    <td className="td">{TBL[a.tbl] && <UndoButton id={a.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
