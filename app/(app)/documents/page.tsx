import PageHeader, { Empty } from '@/components/PageHeader';
import DocumentForm, { type Doc } from '@/components/DocumentForm';
import { Modal, ConfirmButton } from '@/components/ui';
import { createClient } from '@/lib/supabase/server';
import { requireStaffer } from '@/lib/auth';
import { deleteDocument } from '../actions';
import { DOC_CATEGORIES, DOC_KINDS } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'מסמכים' };

export default async function DocumentsPage() {
  const me = await requireStaffer();
  const isMgr = me.role === 'manager';
  const sb = await createClient();
  const { data } = await sb.from('documents').select('*').order('sort').order('title');
  const docs = (data ?? []) as Doc[];
  const cats = [...new Set([...DOC_CATEGORIES, ...docs.map((d) => d.category)])].filter((c) => isMgr || docs.some((d) => d.category === c));

  return (
    <>
      <PageHeader title="מסמכים וקישורים" subtitle={`${docs.length} פריטים`}>
        {isMgr && <Modal title="מסמך חדש" trigger={<button className="btn-primary">מסמך חדש</button>}><DocumentForm /></Modal>}
      </PageHeader>

      {cats.length === 0 ? (
        <Empty>עוד אין מסמכים.</Empty>
      ) : (
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          {cats.map((c) => {
            const items = docs.filter((d) => d.category === c);
            return (
              <section key={c}>
                <div className="mb-2 flex items-baseline justify-between border-b border-mist-300 pb-2">
                  <h2>{c}</h2>
                  {isMgr && <Modal title={`מסמך חדש · ${c}`} trigger={<button className="link text-sm">הוספה</button>}><DocumentForm category={c} /></Modal>}
                </div>
                {items.length === 0 ? (
                  <p className="py-2 text-[15px] text-ink-300">ריק</p>
                ) : (
                  <ul className="divide-y divide-mist-100">
                    {items.map((d) => {
                      const inner = (
                        <>
                          <span className="font-semibold group-hover:text-teal-600">{d.title}</span>
                          <span className="mr-2 text-[12px] font-bold tracking-label text-ink-300">{DOC_KINDS[d.kind]}</span>
                          {d.description && <span className="block text-[14px] text-ink-500">{d.description}</span>}
                        </>
                      );
                      return (
                        <li key={d.id} className="group flex items-start justify-between gap-3 py-2.5">
                          {d.kind === 'text' || !d.url ? (
                            <Modal title={d.title} wide trigger={<button className="text-right">{inner}</button>}>
                              <div className="whitespace-pre-wrap text-[16px] leading-relaxed">{d.body || d.description || '—'}</div>
                            </Modal>
                          ) : (
                            <a href={d.url} target="_blank" rel="noopener noreferrer">{inner}</a>
                          )}
                          {isMgr && (
                            <span data-noprint className="flex shrink-0 gap-3 text-[13px] text-ink-400">
                              <Modal title="עריכת מסמך" trigger={<button className="hover:text-ink-800">עריכה</button>}><DocumentForm d={d} /></Modal>
                              <ConfirmButton className="hover:text-[#b4372f]" run={deleteDocument.bind(null, d.id)}>מחיקה</ConfirmButton>
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
