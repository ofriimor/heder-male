'use client';
import { ActionForm, Field } from './ui';
import { savePlatform } from '@/app/(app)/actions';

export type Platform = { id: string; name: string; url: string; grades: string | null; subject: string | null; description: string | null };

export default function PlatformForm({ p }: { p?: Platform }) {
  return (
    <ActionForm action={savePlatform}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <Field label="שם"><input name="name" defaultValue={p?.name} required className="input" /></Field>
      <Field label="קישור"><input name="url" type="url" dir="ltr" defaultValue={p?.url} required className="input" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="שכבות"><input name="grades" defaultValue={p?.grades ?? ''} placeholder="ז-ט" className="input" /></Field>
        <Field label="מקצוע"><input name="subject" defaultValue={p?.subject ?? ''} className="input" /></Field>
      </div>
      <Field label="תיאור"><textarea name="description" defaultValue={p?.description ?? ''} rows={2} className="input" /></Field>
    </ActionForm>
  );
}
