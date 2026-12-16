import { notFound } from 'next/navigation';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import ShareBar from '@/components/ShareBar';
import StudentForm from '@/components/StudentForm';
import StudentCode from '@/components/StudentCode';
import Avatar from '@/components/Avatar';
import { Modal, ActionForm, Field, Select, ConfirmButton } from '@/components/ui';
import { getWorld, getTrack } from '@/lib/data';
import { groupLessons } from '@/lib/group';
import { canEdit, requireStaffer } from '@/lib/auth';
import { saveStudentNotes, saveTrack, deleteTrack, deleteStudent } from '../../actions';
import { DAYS, SCHEDULE_TYPE, STUDENT_STATUS, TRACK_TYPES, hourLabel, hourTime, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireStaffer();
  const [w, track] = await Promise.all([getWorld(), getTrack(id)]);
  const s = w.students.find((x) => x.id === id);
  if (!s) notFound();
  const lessons = w.lessons;
  const editor = canEdit(me.role);
  const isMgr = me.role === 'manager';
  const mine = groupLessons(lessons.filter((l) => l.student_ids.includes(id) && l.status === 'active'));
  const byDay = [1, 2, 3, 4, 5].map((d) => ({ d, items: mine.filter((g) => g.day === d) })).filter((x) => x.items.length);
  const lastTrack = track?.[0];

  const share = [`*המערכת של ${s.name} בחדר מל"א*`, ...mine.map((g) => `• יום ${DAYS[g.day]}, ${hourLabel(g.hour)}: ${g.subject}${g.lessons[0].replaces ? ` (במקום ${g.lessons[0].replaces})` : ''}`)].join('\n');

  const trackForm = (t?: { id: string; date: string; type: string; title: string; notes: string | null; next_step: string | null; staff_name: string | null }) => (
    <ActionForm action={saveTrack}>
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="student_id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="תאריך"><input type="date" name="date" defaultValue={t?.date ?? todayISO()} className="input" /></Field>
        <Field label="סוג"><Select name="type" defaultValue={t?.type ?? 'שיחה'} options={TRACK_TYPES} /></Field>
      </div>
      <Field label="כותרת"><input name="title" defaultValue={t?.title ?? ''} required className="input" /></Field>
      <Field label="מה קרה"><textarea name="notes" defaultValue={t?.notes ?? ''} rows={4} className="input" /></Field>
      <Field label="צעד הבא"><input name="next_step" defaultValue={t?.next_step ?? ''} className="input" /></Field>
      <Field label="איש/אשת צוות"><input name="staff_name" defaultValue={t?.staff_name ?? me.name} className="input" /></Field>
    </ActionForm>
  );

  return (
    <>
      <Link href="/students" data-noprint className="mb-4 inline-block text-[15px] text-ink-400 hover:text-ink-800">→ כל התלמידים</Link>
      <PageHeader
        lead={<Avatar name={s.name} size={60} />}
        eyebrow={`כיתה ${s.class}`}
        title={s.name}
        subtitle={[
          STUDENT_STATUS[s.status],
          `מערכת ${SCHEDULE_TYPE[s.schedule_type]}`,
          `${new Set(mine.map((g) => `${g.day}-${g.hour}`)).size} שעות בחדר בשבוע`,
        ].join(' · ')}
      >
        <ShareBar text={share} />
        {isMgr && (
          <Modal title="עריכת פרטים" trigger={<button className="btn-secondary">עריכה</button>}>
            <StudentForm s={s} />
          </Modal>
        )}
      </PageHeader>

      <div className="grid gap-12 lg:grid-cols-[1fr_300px]">
        <div className="space-y-12">
          {/* Goal first: it's the reason the student is in the room */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="section-title">מטרה אישית</h2>
              {editor && (
                <Modal title="מטרה והערות" trigger={<button className="link text-sm">עריכה</button>}>
                  <ActionForm action={saveStudentNotes}>
                    <input type="hidden" name="id" value={id} />
                    <Field label="מטרה אישית"><textarea name="personal_goal" defaultValue={s.personal_goal ?? ''} rows={3} className="input" /></Field>
                    <Field label="הערה לצוות"><textarea name="note" defaultValue={s.note ?? ''} rows={3} className="input" /></Field>
                    <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" name="questionnaire_done" defaultChecked={s.questionnaire_done} className="accent-teal-500" /> מילא/ה שאלון</label>
                  </ActionForm>
                </Modal>
              )}
            </div>
            {s.personal_goal ? (
              <p className="rounded-xl bg-teal-50 px-5 py-4 text-lg leading-relaxed text-ink-800">{s.personal_goal}</p>
            ) : (
              <p className="text-ink-400">עוד לא הוגדרה מטרה.</p>
            )}
            {s.note && <p className="mt-4 text-[15px] leading-relaxed text-ink-600">{s.note}</p>}
            {!s.questionnaire_done && s.status === 'active' && <p className="mt-4"><span className="pill-attn">השאלון טרם מולא</span></p>}
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="section-title">תיעוד ומעקב</h2>
              {editor && <Modal title="תיעוד חדש" trigger={<button className="btn-accent">תיעוד חדש</button>}>{trackForm()}</Modal>}
            </div>
            {!track?.length ? (
              <p className="text-ink-400">אין עדיין תיעוד.</p>
            ) : (
              <ol className="divide-y divide-mist-200 border-y border-mist-200">
                {track.map((t) => (
                  <li key={t.id} className="grid gap-x-6 py-4 sm:grid-cols-[88px_1fr]">
                    <div className="mb-1 sm:mb-0">
                      <div className="num text-lg" dir="ltr">{t.date.slice(8, 10)}.{t.date.slice(5, 7)}</div>
                      <div className="text-[12px] text-ink-400">{t.type}</div>
                    </div>
                    <div>
                      <div className="font-bold">{t.title}</div>
                      {t.notes && <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-600">{t.notes}</p>}
                      {t.next_step && <p className="mt-2 text-[15px]"><span className="font-semibold text-teal-700">הלאה: </span>{t.next_step}</p>}
                      <div className="mt-2 flex gap-4 text-[13px] text-ink-400" data-noprint>
                        {t.staff_name && <span>{t.staff_name}</span>}
                        {editor && <Modal title="עריכת תיעוד" trigger={<button className="hover:text-ink-800">עריכה</button>}>{trackForm(t)}</Modal>}
                        {isMgr && <ConfirmButton className="hover:text-[#b4372f]" run={deleteTrack.bind(null, t.id)}>מחיקה</ConfirmButton>}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-10">
          <div className="panel p-5">
            <div className="mb-3 flex items-baseline justify-between">
              <div className="eyebrow">בחדר מל&quot;א</div>
              <Link href={`/schedule?lens=student&v=${id}`} className="link text-sm">בתצוגת שבוע</Link>
            </div>
            {byDay.length === 0 ? (
              <p className="text-ink-400">לא משובץ/ת.</p>
            ) : (
              <ul className="space-y-4">
                {byDay.map(({ d, items }) => (
                  <li key={d}>
                    <div className="font-display text-[15px]">יום {DAYS[d]}</div>
                    <ul className="mt-1 space-y-1">
                      {items.map((g) => (
                        <li key={g.key} className="flex gap-3 text-[15px]">
                          <span className="w-10 shrink-0 text-ink-400" dir="ltr">{hourTime(g.hour).split('–')[0]}</span>
                          <span><b className="font-semibold">{g.subject}</b> · {g.lessons[0].teacher_id ? <Link href={`/teachers/${g.lessons[0].teacher_id}`} className="text-ink-500 hover:text-teal-600">{g.teacher}</Link> : <span className="text-ink-500">{g.teacher}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {lastTrack?.next_step && (
            <div>
              <div className="eyebrow mb-2">הצעד הבא שסוכם</div>
              <p className="rounded-lg bg-sun-100 px-3 py-2 text-[15px]">{lastTrack.next_step}</p>
            </div>
          )}

          {isMgr && (
            <div data-noprint className="space-y-4 border-t border-mist-200 pt-5">
              <div className="eyebrow">כניסת תלמיד</div>
              <StudentCode id={id} />
              <ConfirmButton run={deleteStudent.bind(null, id)}>מחיקת התלמיד/ה</ConfirmButton>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
