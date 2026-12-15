'use client';
import { ActionForm, Field, Select } from './ui';
import { saveTask } from '@/app/(app)/actions';
import { TASK_CATEGORY, TASK_STATUS } from '@/lib/constants';

export type Task = { id: string; title: string; owner: string | null; due: string | null; status: string; category: string; note: string | null };

export default function TaskForm({ t, owners }: { t?: Task; owners: string[] }) {
  return (
    <ActionForm action={saveTask}>
      {t && <input type="hidden" name="id" value={t.id} />}
      <Field label="משימה"><input name="title" defaultValue={t?.title} required className="input" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="אחראי/ת">
          <input name="owner" list="owners" defaultValue={t?.owner ?? ''} className="input" />
          <datalist id="owners">{owners.map((o) => <option key={o} value={o} />)}</datalist>
        </Field>
        <Field label="תאריך יעד"><input type="date" name="due" defaultValue={t?.due ?? ''} className="input" /></Field>
        <Field label="סטטוס"><Select name="status" defaultValue={t?.status ?? 'open'} options={Object.entries(TASK_STATUS)} /></Field>
        <Field label="קטגוריה"><Select name="category" defaultValue={t?.category ?? 'general'} options={Object.entries(TASK_CATEGORY)} /></Field>
      </div>
      <Field label="הערה"><textarea name="note" defaultValue={t?.note ?? ''} rows={3} className="input" /></Field>
    </ActionForm>
  );
}
