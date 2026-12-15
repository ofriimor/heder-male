import Link from 'next/link';
import clsx from 'clsx';
import PageHeader, { Empty } from '@/components/PageHeader';
import ShareBar from '@/components/ShareBar';
import MaterialUpload from '@/components/MaterialUpload';
import PlatformForm, { type Platform } from '@/components/PlatformForm';
import { Modal, ConfirmButton } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { canEdit, requireStaffer } from '@/lib/auth';
import { deleteMaterial, deletePlatform } from '../actions';
import { fileKind, fileUrl, fmtSize } from '@/lib/files';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'חומרים' };

type Material = { id: string; grade: string; subject: string; title: string; kind: string; url: string | null; file_path: string | null; mime: string | null; size: number | null; uploaded_by: string | null; created_at: string };

export default async function MaterialsPage({ searchParams }: { searchParams: Promise<{ g?: string }> }) {
  const sp = await searchParams;
  const me = await requireStaffer();
  const editor = canEdit(me.role);
  const isMgr = me.role === 'manager';
  const sb = await createClient();
  const [{ data: m }, { data: p }] = await Promise.all([
    sb.from('materials').select('*').order('subject').order('created_at', { ascending: false }),
    sb.from('platforms').select('*').order('name'),
  ]);
  const materials = (m ?? []) as Material[];
  const platforms = (p ?? []) as Platform[];
  const grades = [...new Set(materials.map((x) => x.grade))].sort((a, b) => a.localeCompare(b, 'he'));
  const subjects = [...new Set(materials.map((x) => x.subject))];
  const shown = sp.g ? materials.filter((x) => x.grade === sp.g) : materials;

  const groups = new Map<string, Material[]>();
  for (const x of shown) groups.set(x.subject, [...(groups.get(x.subject) ?? []), x]);

  const share = ['*פלטפורמות למידה — חדר מל"א*', ...platforms.map((x) => `• ${x.name}: ${x.url}`)].join('\n');

  return (
    <>
      <PageHeader title="חומרים ופלטפורמות" subtitle={`${materials.length} חומרים · ${platforms.length} פלטפורמות`}>
        <ShareBar text={share} />
        {editor && <Modal title="הוספת חומר" trigger={<button className="btn-primary">הוספת חומר</button>}><MaterialUpload grades={grades} subjects={subjects} /></Modal>}
      </PageHeader>

      {grades.length > 1 && (
        <div data-noprint className="seg mb-8">
          <Link href="/materials" className={clsx('seg-item', !sp.g && 'seg-item-on')}>כל השכבות</Link>
          {grades.map((g) => <Link key={g} href={`/materials?g=${encodeURIComponent(g)}`} className={clsx('seg-item', sp.g === g && 'seg-item-on')}>שכבה {g}</Link>)}
        </div>
      )}

      {groups.size === 0 ? (
        <Empty>עוד לא הועלו חומרים.</Empty>
      ) : (
        <div className="space-y-10">
          {[...groups].map(([subject, items]) => (
            <section key={subject}>
              <h2 className="mb-2">{subject}</h2>
              <ul className="divide-y divide-mist-200 border-y border-mist-200">
                {items.map((x) => {
                  const href = x.kind === 'link' ? x.url! : fileUrl(x.file_path!);
                  return (
                    <li key={x.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
                      <span className="w-12 shrink-0 text-[12px] font-bold tracking-label text-ink-400">{fileKind(x.mime, x.kind, x.file_path)}</span>
                      <a href={href} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 font-semibold hover:text-teal-600">{x.title}</a>
                      <span className="text-[13px] text-ink-400">שכבה {x.grade}{x.size ? ` · ${fmtSize(x.size)}` : ''}{x.uploaded_by ? ` · ${x.uploaded_by}` : ''}</span>
                      <span data-noprint className="flex gap-3 text-[13px] text-ink-400">
                        {x.file_path && <a href={fileUrl(x.file_path, x.title)} className="hover:text-ink-800">הורדה</a>}
                        {isMgr && <ConfirmButton className="hover:text-[#b4372f]" run={deleteMaterial.bind(null, x.id)}>מחיקה</ConfirmButton>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <section className="mt-14">
        <div className="mb-3 flex items-baseline justify-between">
          <h2>פלטפורמות למידה</h2>
          {isMgr && <Modal title="פלטפורמה חדשה" trigger={<button className="link text-sm">הוספה</button>}><PlatformForm /></Modal>}
        </div>
        {platforms.length === 0 ? (
          <p className="text-ink-400">אין עדיין פלטפורמות.</p>
        ) : (
          <div className="grid gap-px overflow-hidden rounded-lg border border-mist-200 bg-mist-200 sm:grid-cols-2 lg:grid-cols-3">
            {platforms.map((x) => (
              <div key={x.id} className="bg-white p-4">
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="font-display text-lg hover:text-teal-600">{x.name}</a>
                <div className="text-[13px] text-ink-400">{[x.subject, x.grades].filter(Boolean).join(' · ')}</div>
                {x.description && <p className="mt-2 text-[15px] text-ink-600">{x.description}</p>}
                {isMgr && (
                  <div data-noprint className="mt-3 flex gap-3 text-[13px] text-ink-400">
                    <Modal title="עריכת פלטפורמה" trigger={<button className="hover:text-ink-800">עריכה</button>}><PlatformForm p={x} /></Modal>
                    <ConfirmButton className="hover:text-[#b4372f]" run={deletePlatform.bind(null, x.id)}>מחיקה</ConfirmButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
