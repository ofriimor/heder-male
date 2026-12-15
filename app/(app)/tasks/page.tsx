import Link from 'next/link';
import clsx from 'clsx';
import PageHeader, { Empty } from '@/components/PageHeader';
import ShareBar from '@/components/ShareBar';
import TaskForm, { type Task } from '@/components/TaskForm';
import TaskStatus from '@/components/TaskStatus';
import { Modal, ConfirmButton } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { getStaff } from '@/lib/data';
import { canEdit, requireStaffer } from '@/lib/auth';
import { deleteTask } from '../actions';
import { TASK_CATEGORY, TASK_STATUS, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'משימות' };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const me = await requireStaffer();
  const editor = canEdit(me.role);
  const sb = await createClient();
  const [{ data }, staff] = await Promise.all([sb.from('tasks').select('*').order('due', { nullsFirst: false }), getStaff()]);
  const today = todayISO();
  let tasks = (data ?? []) as Task[];
  if (sp.cat) tasks = tasks.filter((t) => t.category === sp.cat);
  const open = tasks.filter((t) => t.status !== 'done');
  const done = tasks.filter((t) => t.status === 'done');
  const owners = staff.map((s) => s.name);

  const share = ['*משימות פתוחות — חדר מל"א*', ...open.map((t) => `• ${t.title}${t.owner ? ` — ${t.owner}` : ''}${t.due ? ` (עד ${t.due.slice(8, 10)}.${t.due.slice(5, 7)})` : ''}`)].join('\n');

  const row = (t: Task) => {
    const late = t.status !== 'done' && t.due && t.due < today;
    return (
      <li key={t.id} className="flex items-start gap-4 py-3.5">
        <TaskStatus id={t.id} status={t.status} disabled={!editor} />
        <div className="min-w-0 flex-1">
          <div className={clsx('text-[16px] font-semibold', t.status === 'done' && 'text-ink-300 line-through')}>{t.title}</div>
          <div className="mt-0.5 text-[14px] text-ink-400">
            {[TASK_CATEGORY[t.category], t.status === 'in_progress' ? TASK_STATUS.in_progress : null, t.owner].filter(Boolean).join(' · ')}
          </div>
          {t.note && <p className="mt-1 text-[15px] text-ink-600">{t.note}</p>}
        </div>
        {t.due && (
          <div className={clsx('shrink-0 text-left', late ? 'text-sun-700' : 'text-ink-400')}>
            <div className="num text-lg" dir="ltr">{t.due.slice(8, 10)}.{t.due.slice(5, 7)}</div>
            {late && <div className="text-[11px] font-semibold">באיחור</div>}
          </div>
        )}
        <div data-noprint className="flex shrink-0 gap-3 pt-1 text-[13px] text-ink-400">
          {editor && <Modal title="עריכת משימה" trigger={<button className="hover:text-ink-800">עריכה</button>}><TaskForm t={t} owners={owners} /></Modal>}
          {me.role === 'manager' && <ConfirmButton className="hover:text-[#b4372f]" run={deleteTask.bind(null, t.id)}>מחיקה</ConfirmButton>}
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader title="משימות" subtitle={`${open.length} פתוחות`}>
        <ShareBar text={share} />
        {editor && <Modal title="משימה חדשה" trigger={<button className="btn-primary">משימה חדשה</button>}><TaskForm owners={owners} /></Modal>}
      </PageHeader>

      <div data-noprint className="mb-6 seg">
        {[['', 'הכול'], ...Object.entries(TASK_CATEGORY)].map(([k, l]) => (
          <Link key={k} href={k ? `/tasks?cat=${k}` : '/tasks'} className={clsx('seg-item', (sp.cat ?? '') === k && 'seg-item-on')}>{l}</Link>
        ))}
      </div>

      {open.length === 0 ? <Empty>אין משימות פתוחות.</Empty> : <ul className="divide-y divide-mist-200 border-y border-mist-200">{open.map(row)}</ul>}

      {done.length > 0 && (
        <details className="mt-10">
          <summary className="cursor-pointer text-[15px] text-ink-400">בוצעו ({done.length})</summary>
          <ul className="mt-2 divide-y divide-mist-200 border-y border-mist-200">{done.map(row)}</ul>
        </details>
      )}
    </>
  );
}
