'use client';
import { ActionForm, Field, Select } from './ui';
import { saveDocument } from '@/app/(app)/actions';
import { DOC_CATEGORIES, DOC_KINDS } from '@/lib/constants';

export type Doc = { id: string; title: string; category: string; kind: string; url: string | null; description: string | null; body: string | null; sort: number };

export default function DocumentForm({ d, category }: { d?: Doc; category?: string }) {
  return (
    <ActionForm action={saveDocument}>
      {d && <input type="hidden" name="id" value={d.id} />}
      <Field label="כותרת"><input name="title" defaultValue={d?.title} required className="input" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="קטגוריה"><Select name="category" defaultValue={d?.category ?? category ?? DOC_CATEGORIES[0]} options={DOC_CATEGORIES} /></Field>
        <Field label="סוג"><Select name="kind" defaultValue={d?.kind ?? 'link'} options={Object.entries(DOC_KINDS)} /></Field>
      </div>
      <Field label="קישור (לא חובה לטקסט)"><input name="url" type="url" dir="ltr" defaultValue={d?.url ?? ''} className="input" /></Field>
      <Field label="תיאור"><input name="description" defaultValue={d?.description ?? ''} className="input" /></Field>
      <Field label="טקסט (לסוג טקסט)"><textarea name="body" defaultValue={d?.body ?? ''} rows={5} className="input" /></Field>
      <Field label="סדר"><input name="sort" type="number" defaultValue={d?.sort ?? 0} className="input w-24" /></Field>
    </ActionForm>
  );
}
