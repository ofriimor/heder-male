import Link from 'next/link';
import clsx from 'clsx';
import PageHeader, { Empty } from '@/components/PageHeader';
import ShareBar from '@/components/ShareBar';
import WeekView from '@/components/WeekView';
import LessonBlock from '@/components/LessonBlock';
import LessonForm from '@/components/LessonForm';
import SlotOffForm from '@/components/SlotOffForm';
import { Modal, ActionForm, Field } from '@/components/ui';
import { getLessons, getSlotOff, getStaff, getStudents, getTimetable, getExceptions, isOff, type Lesson } from '@/lib/data';
import { groupLessons, type LessonGroup } from '@/lib/group';
import { requireStaffer } from '@/lib/auth';
import { saveTimetableCell } from '../actions';
import { DAYS, HOURS, SCHOOL_DAYS, hourLabel, hourTime, nowInSchool, sortClasses, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'מערכת' };

type Lens = 'room' | 'class' | 'teacher' | 'student' | 'hour';
type SP = { lens?: string; v?: string; d?: string; h?: string; check?: string };

const LENSES: [Lens, string][] = [
  ['room', 'החדר'],
  ['hour', 'לפי שעה'],
  ['class', 'כיתה'],
  ['teacher', 'מורה'],
  ['student', 'תלמיד/ה'],
];

export default async function SchedulePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const lens = (LENSES.some(([k]) => k === sp.lens) ? sp.lens : 'room') as Lens;
  const me = await requireStaffer();
  const isMgr = me.role === 'manager';
  const today = todayISO();
  const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [lessons, timetable, staff, students, off, exceptions] = await Promise.all([
    getLessons(),
    getTimetable(),
    getStaff(),
    getStudents(),
    getSlotOff(),
    getExceptions(today, in30),
  ]);
  const now = nowInSchool();
  const classes = [...new Set([...timetable.map((t) => t.class), ...students.map((s) => s.class)])].sort(sortClasses);
  const teachers = staff.filter((s) => lessons.some((l) => l.teacher_id === s.id || l.co_teacher_id === s.id));

  const editGroup = (g: LessonGroup, block: React.ReactNode) =>
    isMgr ? (
      <Modal key={g.key} title={`${g.subject} · יום ${DAYS[g.day]}, שעה ${g.hour}`} wide trigger={<button className="block w-full text-right">{block}</button>}>
        <GroupDetail g={g} students={students} staff={staff} />
      </Modal>
    ) : (
      <Modal key={g.key} title={`${g.subject} · יום ${DAYS[g.day]}, שעה ${g.hour}`} trigger={<button className="block w-full text-right">{block}</button>}>
        <GroupDetail g={g} students={students} />
      </Modal>
    );

  // ---------- build view ----------
  let title = 'מערכת החדר';
  let subtitle: React.ReactNode = 'כל המפגשים בחדר מל"א בשבוע';
  let cells: Record<string, React.ReactNode> = {};
  let share = '';
  let picker: React.ReactNode = null;
  let slotScope: { scope: string; ref: string; label: string } | null = null;

  const fillFrom = (gs: LessonGroup[], opts: { showTeacher?: boolean; showClasses?: boolean } = {}) => {
    const out: Record<string, React.ReactNode> = {};
    const bySlot = new Map<string, LessonGroup[]>();
    for (const g of gs) bySlot.set(`${g.day}-${g.hour}`, [...(bySlot.get(`${g.day}-${g.hour}`) ?? []), g]);
    for (const [k, list] of bySlot) out[k] = list.map((g) => editGroup(g, <LessonBlock g={g} dense {...opts} />));
    return out;
  };
  const shareOf = (gs: LessonGroup[], head: string) =>
    [
      `*${head}*`,
      ...SCHOOL_DAYS.flatMap((d) => {
        const list = gs.filter((g) => g.day === d && g.status === 'active');
        return list.length ? [`\n*יום ${DAYS[d]}*`, ...list.map((g) => `• שעה ${g.hour}: ${g.subject} — ${g.teacher ?? ''} · ${g.classes.join(' ')}`)] : [];
      }),
    ].join('\n');

  const pick = (items: [string, string][], current: string | undefined, l: Lens) => (
    <div className="flex flex-wrap gap-x-1 gap-y-1">
      {items.map(([v, label]) => (
        <Link
          key={v}
          href={`/schedule?lens=${l}&v=${encodeURIComponent(v)}`}
          className={clsx('rounded px-2.5 py-1 text-[15px]', v === current ? 'bg-ink-800 font-semibold text-white' : 'text-ink-500 hover:bg-mist-100 hover:text-ink-800')}
        >
          {label}
        </Link>
      ))}
    </div>
  );

  if (lens === 'room') {
    let gs = groupLessons(lessons);
    if (sp.check) {
      gs = gs.filter((g) => g.needsCheck);
      subtitle = `${gs.length} מפגשים מסומנים לבדיקה`;
    }
    cells = fillFrom(gs);
    share = shareOf(gs, 'מערכת חדר מל"א');
  }

  if (lens === 'class') {
    const cls = sp.v && classes.includes(sp.v) ? sp.v : classes[0];
    picker = pick(classes.map((c) => [c, c]), cls, 'class');
    if (cls) {
      title = `כיתה ${cls}`;
      subtitle = 'המערכת הכיתתית, עם השעות שבהן תלמידים יוצאים לחדר';
      slotScope = { scope: 'class', ref: cls, label: `כיתה ${cls}` };
      const mine = groupLessons(lessons.filter((l) => (l.class ?? '').split(/\s+/).includes(cls)));
      for (const h of HOURS)
        for (const d of SCHOOL_DAYS) {
          if (isOff(off, 'class', cls, d, h.n)) continue;
          const reg = timetable.find((t) => t.class === cls && t.day === d && t.hour === h.n);
          const room = mine.filter((g) => g.day === d && g.hour === h.n);
          if (!reg && !room.length) continue;
          const regular = reg ? (
            <div className={clsx('px-2.5 py-1 text-[13px] leading-snug', room.length ? 'text-ink-400' : 'text-ink-700')}>
              <span className="font-semibold">{reg.subject}</span>
              {reg.teacher && <span className="block text-[12px] text-ink-400">{reg.teacher}</span>}
            </div>
          ) : null;
          cells[`${d}-${h.n}`] = (
            <>
              {room.map((g) => editGroup(g, <LessonBlock g={g} dense showClasses={false} />))}
              {isMgr ? (
                <Modal title={`${cls} · יום ${DAYS[d]}, שעה ${h.n}`} trigger={<button className="block w-full text-right">{regular ?? <span className="block px-2.5 text-[12px] text-ink-300">+</span>}</button>}>
                  <ActionForm action={saveTimetableCell}>
                    <input type="hidden" name="class" value={cls} />
                    <input type="hidden" name="day" value={d} />
                    <input type="hidden" name="hour" value={h.n} />
                    <Field label="מקצוע (ריק — מחיקה)"><input name="subject" defaultValue={reg?.subject ?? ''} className="input" /></Field>
                    <Field label="מורה"><input name="teacher" defaultValue={reg?.teacher ?? ''} className="input" /></Field>
                  </ActionForm>
                </Modal>
              ) : (
                regular
              )}
            </>
          );
        }
      share = [
        `*מערכת כיתה ${cls}*`,
        ...SCHOOL_DAYS.flatMap((d) => [
          `\n*יום ${DAYS[d]}*`,
          ...HOURS.flatMap((h) => {
            const room = mine.find((g) => g.day === d && g.hour === h.n && g.status === 'active');
            const reg = timetable.find((t) => t.class === cls && t.day === d && t.hour === h.n);
            return room ? [`• ${h.n}: מל"א — ${room.subject} (${room.teacher})`] : reg ? [`• ${h.n}: ${reg.subject}`] : [];
          }),
        ]),
      ].join('\n');
    }
  }

  if (lens === 'teacher') {
    const t = staff.find((s) => s.id === sp.v) ?? teachers[0];
    picker = pick(teachers.map((s) => [s.id, s.name]), t?.id, 'teacher');
    if (t) {
      title = t.name;
      const mine = groupLessons(lessons.filter((l) => l.teacher_id === t.id || l.co_teacher_id === t.id)).filter((g) => !isOff(off, 'teacher', t.name, g.day, g.hour));
      const slots = new Set(mine.filter((g) => g.status === 'active').map((g) => `${g.day}-${g.hour}`)).size;
      subtitle = `${slots} שעות בחדר בשבוע · ${new Set(mine.flatMap((g) => g.classes)).size} כיתות`;
      slotScope = { scope: 'teacher', ref: t.name, label: t.name };
      cells = fillFrom(mine, { showTeacher: false });
      share = shareOf(mine, `המערכת של ${t.name} בחדר מל"א`);
    }
  }

  if (lens === 'student') {
    const s = students.find((x) => x.id === sp.v) ?? students[0];
    picker = (
      <form className="flex gap-2">
        <input type="hidden" name="lens" value="student" />
        <select name="v" defaultValue={s?.id} className="input w-auto min-w-56">
          {[...students].sort((a, b) => sortClasses(a.class, b.class) || a.name.localeCompare(b.name, 'he')).map((x) => (
            <option key={x.id} value={x.id}>{x.class} · {x.name}</option>
          ))}
        </select>
        <button className="btn-secondary">הצגה</button>
      </form>
    );
    if (s) {
      title = s.name;
      subtitle = <Link href={`/students/${s.id}`} className="link">כיתה {s.class} · לכרטיס התלמיד</Link>;
      slotScope = { scope: 'student', ref: s.id, label: s.name };
      const mine = groupLessons(lessons.filter((l) => l.student_ids.includes(s.id))).filter((g) => !isOff(off, 'student', s.id, g.day, g.hour));
      cells = fillFrom(mine, { showClasses: false });
      // forwardable to parents: schedule only
      share = [`*המערכת של ${s.name} בחדר מל"א*`, ...mine.map((g) => `• יום ${DAYS[g.day]}, ${hourLabel(g.hour)}: ${g.subject}${g.lessons[0].replaces ? ` (במקום ${g.lessons[0].replaces})` : ''}`)].join('\n');
    }
  }

  if (lens === 'hour') {
    const day = Number(sp.d) || (SCHOOL_DAYS.includes(now.day) ? now.day : 1);
    const hour = Number(sp.h) || now.hour || now.nextHour || 1;
    const here = lessons.filter((l) => l.day === day && l.hour === hour);
    const roomOf = (c: string) => here.find((l) => (l.class ?? '').split(/\s+/).includes(c));
    title = 'מה לומדים עכשיו';
    subtitle = `יום ${DAYS[day]} · שעה ${hour} · ${hourTime(hour)}`;
    share = [`*מה לומדים — יום ${DAYS[day]}, שעה ${hour}*`, ...classes.map((c) => {
      const r = roomOf(c);
      return `• ${c}: ${r ? `מל"א — ${r.subject}` : timetable.find((t) => t.class === c && t.day === day && t.hour === hour)?.subject ?? '—'}`;
    })].join('\n');
    const link = (d: number, h: number) => `/schedule?lens=hour&d=${d}&h=${h}`;
    return (
      <>
        <PageHeader title={title} subtitle={subtitle}><ShareBar text={share} /></PageHeader>
        <LensTabs lens={lens} />
        <div className="mb-3 flex flex-wrap gap-2" data-noprint>
          <div className="seg">{SCHOOL_DAYS.map((d) => <Link key={d} href={link(d, hour)} className={clsx('seg-item', d === day && 'seg-item-on')}>{DAYS[d]}</Link>)}</div>
        </div>
        <div className="mb-8 flex flex-wrap gap-1" data-noprint>
          {HOURS.map((h) => (
            <Link key={h.n} href={link(day, h.n)} className={clsx('w-12 rounded border py-1 text-center', h.n === hour ? 'border-ink-800 bg-ink-800 text-white' : 'border-mist-300 bg-white text-ink-600')}>
              <span className="num block text-base">{h.n}</span>
              <span className="block text-[10px] opacity-70" dir="ltr">{h.from}</span>
            </Link>
          ))}
        </div>
        {classes.length === 0 ? (
          <Empty>אין מערכת כיתתית.</Empty>
        ) : (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-mist-200 bg-mist-200 sm:grid-cols-3 lg:grid-cols-5">
            {classes.map((c) => {
              const r = roomOf(c);
              const reg = timetable.find((t) => t.class === c && t.day === day && t.hour === hour);
              return (
                <Link key={c} href={`/schedule?lens=class&v=${encodeURIComponent(c)}`} className={clsx('block p-3', r?.status === 'active' ? 'bg-teal-50' : r?.status === 'attention' ? 'bg-sun-100' : 'bg-white hover:bg-mist-50')}>
                  <div className="num text-lg">{c}</div>
                  <div className={clsx('mt-1 text-[14px] font-semibold', r?.status === 'active' ? 'text-teal-700' : 'text-ink-700')}>
                    {r ? (r.status === 'active' ? `מל"א · ${r.subject}` : r.status === 'released' ? 'משוחררים' : 'אין מענה') : reg?.subject ?? '—'}
                  </div>
                  {r?.status === 'active' && reg && <div className="text-[12px] text-ink-400">במקום {r.replaces ?? reg.subject}</div>}
                </Link>
              );
            })}
          </div>
        )}
      </>
    );
  }

  const exList = exceptions
    .map((e) => ({ e, l: lessons.find((x) => x.id === e.lesson_id) }))
    .filter((x): x is { e: (typeof exceptions)[number]; l: Lesson } => !!x.l);

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}>
        {share && <ShareBar text={share} />}
        {isMgr && lens === 'room' && (
          <Modal title="מפגש חדש" wide trigger={<button className="btn-primary">מפגש חדש</button>}>
            <LessonForm staff={staff} students={students} />
          </Modal>
        )}
      </PageHeader>
      <LensTabs lens={lens} />
      {picker && <div className="mb-8" data-noprint>{picker}</div>}

      <WeekView days={SCHOOL_DAYS} cells={cells} today={now.day} nowHour={now.hour} />

      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-400" data-noprint>
        <span><span className="ml-1.5 inline-block h-3 w-[3px] translate-y-0.5 bg-teal-500" />מפגש בחדר</span>
        <span><span className="ml-1.5 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-sun-400" />מסומן לבדיקה</span>
        <span><span className="ml-1.5 inline-block h-3 w-4 translate-y-0.5 rounded-sm bg-sun-100" />אין מענה</span>
      </p>

      {lens === 'room' && exList.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-3">ביטולים קרובים</h2>
          <ul className="divide-y divide-mist-200 border-y border-mist-200 text-[15px]">
            {exList.map(({ e, l }) => (
              <li key={e.id} className="flex justify-between py-2">
                <span>{l.subject} · {l.class} · שעה {l.hour}</span>
                <span className="text-ink-400" dir="ltr">{e.date.slice(8, 10)}.{e.date.slice(5, 7)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isMgr && slotScope && <SlotOffForm scope={slotScope.scope} refName={slotScope.ref} label={slotScope.label} hidden={off.filter((o) => o.scope === slotScope!.scope && o.ref === slotScope!.ref).map((o) => ({ day: o.day, hour: o.hour }))} />}
    </>
  );
}

function LensTabs({ lens }: { lens: Lens }) {
  return (
    <div className="mb-6 overflow-x-auto" data-noprint>
      <div className="seg">
        {LENSES.map(([k, l]) => (
          <Link key={k} href={k === 'room' ? '/schedule' : `/schedule?lens=${k}`} className={clsx('seg-item whitespace-nowrap', k === lens && 'seg-item-on')}>{l}</Link>
        ))}
      </div>
    </div>
  );
}

function GroupDetail({ g, students, staff }: { g: LessonGroup; students: { id: string; name: string; class: string }[]; staff?: Awaited<ReturnType<typeof getStaff>> }) {
  const list = students.filter((s) => g.studentIds.includes(s.id));
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[15px]">
        <div><dt className="eyebrow">מורה</dt><dd>{[g.teacher, g.coTeacher].filter(Boolean).join(' ו') || '—'}</dd></div>
        <div><dt className="eyebrow">שעה</dt><dd dir="rtl">{g.hour} · <span dir="ltr">{hourTime(g.hour)}</span></dd></div>
        <div><dt className="eyebrow">כיתות</dt><dd>{g.classes.join(' ') || '—'}</dd></div>
        <div><dt className="eyebrow">במקום</dt><dd>{[...new Set(g.lessons.map((l) => l.replaces).filter(Boolean))].join(' · ') || '—'}</dd></div>
      </dl>
      {g.lessons.some((l) => l.note) && (
        <div className="space-y-1 border-r-[3px] border-sun-400 pr-3 text-[14px] text-ink-600">
          {g.lessons.filter((l) => l.note).map((l) => <p key={l.id}><b>{l.class}:</b> {l.note}</p>)}
        </div>
      )}
      <div>
        <div className="eyebrow mb-2">תלמידים ({list.length})</div>
        {list.length ? (
          <ul className="columns-2 text-[15px]">
            {list.map((s) => <li key={s.id}><Link href={`/students/${s.id}`} className="hover:underline">{s.name}</Link> <span className="text-ink-400">{s.class}</span></li>)}
          </ul>
        ) : (
          <p className="text-ink-400">כל הקבוצה מהכיתה</p>
        )}
      </div>
      {staff && (
        <div className="border-t border-mist-200 pt-4">
          <div className="eyebrow mb-2">עריכה לפי כיתה</div>
          <ul className="space-y-1">
            {g.lessons.map((l) => (
              <li key={l.id}>
                <Modal title={`עריכת מפגש · ${l.class ?? ''}`} wide trigger={<button className="link text-[15px]">{l.class ?? 'ללא כיתה'} — עריכה</button>}>
                  <LessonForm lesson={l} staff={staff} students={students as never} />
                </Modal>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
