'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import WeekView from './WeekView';
import LessonBlock from './LessonBlock';
import LessonForm from './LessonForm';
import SlotOffForm from './SlotOffForm';
import ShareBar from './ShareBar';
import { Modal, ActionForm, Field, ConfirmButton } from './ui';
import { saveTimetableCell, cancelOnce, restoreOnce } from '@/app/(app)/actions';
import type { World, Exception, Lesson } from '@/lib/data';
import { groupLessons, type LessonGroup } from '@/lib/group';
import { DAYS, HOURS, SCHOOL_DAYS, hourTime, sortClasses } from '@/lib/constants';

export type Lens = 'room' | 'hour' | 'class' | 'teacher' | 'student';
const LENSES: [Lens, string][] = [
  ['room', 'החדר'],
  ['hour', 'לפי שעה'],
  ['class', 'כיתה'],
  ['teacher', 'מורה'],
  ['student', 'תלמיד/ה'],
];

type Init = { lens: Lens; v?: string; d?: number; h?: number; check?: boolean; day?: number };

export default function ScheduleExplorer({
  world: w,
  exceptions,
  isAdmin,
  myStaffId,
  init,
  now,
}: {
  world: World;
  exceptions: Exception[];
  isAdmin: boolean;
  myStaffId: string | null;
  init: Init;
  now: { day: number; hour: number | null; nextHour: number | null };
}) {
  const classes = useMemo(() => [...new Set([...w.timetable.map((t) => t.class), ...w.students.map((s) => s.class)])].sort(sortClasses), [w]);
  const teachers = useMemo(() => w.staff.filter((s) => w.lessons.some((l) => l.teacher_id === s.id || l.co_teacher_id === s.id)), [w]);
  const students = useMemo(() => [...w.students].sort((a, b) => sortClasses(a.class, b.class) || a.name.localeCompare(b.name, 'he')), [w]);

  const [lens, setLens] = useState<Lens>(init.lens);
  const [cls, setCls] = useState(init.lens === 'class' && init.v && classes.includes(init.v) ? init.v : classes[0]);
  const [tid, setTid] = useState(init.lens === 'teacher' && init.v ? init.v : myStaffId && teachers.some((t) => t.id === myStaffId) ? myStaffId : teachers[0]?.id);
  const [sid, setSid] = useState(init.lens === 'student' && init.v ? init.v : students[0]?.id);
  const schoolNow = SCHOOL_DAYS.includes(now.day);
  const [hd, setHd] = useState(init.d ?? (schoolNow ? now.day : 1));
  const [hh, setHh] = useState(init.h ?? now.hour ?? now.nextHour ?? 1);
  const [onlyCheck, setOnlyCheck] = useState(!!init.check);

  // Keep the URL shareable without a server round trip.
  useEffect(() => {
    const p = new URLSearchParams();
    if (lens !== 'room') p.set('lens', lens);
    if (lens === 'class' && cls) p.set('v', cls);
    if (lens === 'teacher' && tid) p.set('v', tid);
    if (lens === 'student' && sid) p.set('v', sid);
    if (lens === 'hour') {
      p.set('d', String(hd));
      p.set('h', String(hh));
    }
    if (lens === 'room' && onlyCheck) p.set('check', '1');
    const qs = p.toString();
    window.history.replaceState(null, '', qs ? `/schedule?${qs}` : '/schedule');
  }, [lens, cls, tid, sid, hd, hh, onlyCheck]);

  const allGroups = useMemo(() => groupLessons(w.lessons), [w]);
  const off = (scope: string, ref: string, d: number, h: number) => w.slotOff.some((o) => o.scope === scope && o.ref === ref && o.day === d && o.hour === h);

  const block = (g: LessonGroup, opts: { showTeacher?: boolean; showClasses?: boolean } = {}) => (
    <Modal key={g.key} title={`${g.subject} · יום ${DAYS[g.day]}, שעה ${g.hour}`} wide trigger={<button className="block w-full text-right"><LessonBlock g={g} dense mine={!!myStaffId && g.lessons.some((l) => l.teacher_id === myStaffId || l.co_teacher_id === myStaffId)} {...opts} /></button>}>
      <GroupDetail g={g} world={w} isAdmin={isAdmin} />
    </Modal>
  );
  const fill = (gs: LessonGroup[], opts?: { showTeacher?: boolean; showClasses?: boolean }) => {
    const out: Record<string, React.ReactNode> = {};
    const by = new Map<string, LessonGroup[]>();
    for (const g of gs) by.set(`${g.day}-${g.hour}`, [...(by.get(`${g.day}-${g.hour}`) ?? []), g]);
    for (const [k, list] of by) out[k] = list.map((g) => block(g, opts));
    return out;
  };
  const shareOf = (gs: LessonGroup[], head: string) =>
    [`*${head}*`, ...SCHOOL_DAYS.flatMap((d) => {
      const list = gs.filter((g) => g.day === d && g.status === 'active');
      return list.length ? [`\n*יום ${DAYS[d]}*`, ...list.map((g) => `• שעה ${g.hour}: ${g.subject} — ${g.teacher ?? ''} · ${g.classes.join(' ')}`)] : [];
    })].join('\n');

  let title = 'מערכת החדר';
  let subtitle: React.ReactNode = 'כל המפגשים בחדר מל"א בשבוע';
  let cells: Record<string, React.ReactNode> = {};
  let share = '';
  let picker: React.ReactNode = null;
  let slot: { scope: string; ref: string; label: string } | null = null;
  let body: React.ReactNode = null;

  const chips = (items: [string, string][], cur: string | undefined, set: (v: string) => void) => (
    <div className="flex flex-wrap gap-1">
      {items.map(([v, label]) => (
        <button key={v} onClick={() => set(v)} className={clsx('rounded-md px-3 py-1.5 text-[14px] transition-colors', v === cur ? 'bg-ink-800 font-semibold text-white' : 'bg-white text-ink-600 ring-1 ring-mist-200 hover:ring-ink-300')}>
          {label}
        </button>
      ))}
    </div>
  );

  if (lens === 'room') {
    const gs = onlyCheck ? allGroups.filter((g) => g.needsCheck) : allGroups;
    if (onlyCheck) subtitle = `${gs.length} מפגשים מסומנים לבדיקה`;
    cells = fill(gs);
    share = shareOf(gs, 'מערכת חדר מל"א');
    picker = (
      <label className="inline-flex items-center gap-2 text-[14px] text-ink-600">
        <input type="checkbox" checked={onlyCheck} onChange={(e) => setOnlyCheck(e.target.checked)} className="accent-teal-500" /> רק מה שמסומן לבדיקה
      </label>
    );
  }

  if (lens === 'class' && cls) {
    title = `כיתה ${cls}`;
    subtitle = 'המערכת של הכיתה. השעות שבהן יוצאים לחדר מסומנות בירוק';
    picker = chips(classes.map((c) => [c, c]), cls, setCls);
    slot = { scope: 'class', ref: cls, label: `כיתה ${cls}` };
    const room = groupLessons(w.lessons.filter((l) => (l.class ?? '').split(/\s+/).includes(cls)));
    for (const h of HOURS)
      for (const d of SCHOOL_DAYS) {
        if (off('class', cls, d, h.n)) continue;
        const reg = w.timetable.find((t) => t.class === cls && t.day === d && t.hour === h.n);
        const rg = room.filter((g) => g.day === d && g.hour === h.n);
        if (!reg && !rg.length) continue;
        const regular = reg ? (
          <div className={clsx('px-2 py-1 text-[13px] leading-snug', rg.length ? 'text-ink-300' : 'text-ink-700')}>
            <span className={clsx(!rg.length && 'font-semibold')}>{reg.subject}</span>
            {reg.teacher && !rg.length && <span className="block text-[12px] text-ink-400">{reg.teacher}</span>}
          </div>
        ) : null;
        cells[`${d}-${h.n}`] = (
          <>
            {rg.map((g) => block(g, { showClasses: false }))}
            {isAdmin ? (
              <Modal title={`${cls} · יום ${DAYS[d]}, שעה ${h.n}`} trigger={<button className="block w-full rounded-md text-right hover:bg-mist-50" title="עריכת השעה בכיתה">{regular ?? <span className="block px-2 py-1 text-[12px] text-ink-300">עריכה</span>}</button>}>
                <ActionForm action={saveTimetableCell}>
                  <input type="hidden" name="class" value={cls} />
                  <input type="hidden" name="day" value={d} />
                  <input type="hidden" name="hour" value={h.n} />
                  <Field label="מקצוע בכיתה (ריק = מחיקה)"><input name="subject" defaultValue={reg?.subject ?? ''} className="input" /></Field>
                  <Field label="מורים"><input name="teacher" defaultValue={reg?.teacher ?? ''} className="input" /></Field>
                </ActionForm>
              </Modal>
            ) : (
              regular
            )}
          </>
        );
      }
    share = [`*מערכת כיתה ${cls}*`, ...SCHOOL_DAYS.flatMap((d) => [`\n*יום ${DAYS[d]}*`, ...HOURS.flatMap((h) => {
      const r = room.find((g) => g.day === d && g.hour === h.n && g.status === 'active');
      const reg = w.timetable.find((t) => t.class === cls && t.day === d && t.hour === h.n);
      return r ? [`• ${h.n}: מל"א — ${r.subject} (${r.teacher})`] : reg ? [`• ${h.n}: ${reg.subject}`] : [];
    })])].join('\n');
  }

  if (lens === 'teacher') {
    const t = w.staff.find((s) => s.id === tid);
    picker = chips(teachers.map((s) => [s.id, s.name]), tid, setTid);
    if (t) {
      title = t.name;
      const mine = groupLessons(w.lessons.filter((l) => l.teacher_id === t.id || l.co_teacher_id === t.id)).filter((g) => !off('teacher', t.name, g.day, g.hour));
      const act = mine.filter((g) => g.status === 'active');
      subtitle = (
        <>
          {new Set(act.map((g) => `${g.day}-${g.hour}`)).size} שעות בשבוע · {new Set(act.flatMap((g) => g.studentIds)).size} תלמידים ·{' '}
          <Link href={`/teachers/${t.id}`} className="link">לכרטיס המורה</Link>
        </>
      );
      slot = { scope: 'teacher', ref: t.name, label: t.name };
      cells = fill(mine, { showTeacher: false });
      share = shareOf(mine, `המערכת של ${t.name} בחדר מל"א`);
    }
  }

  if (lens === 'student') {
    const s = w.students.find((x) => x.id === sid);
    picker = (
      <select value={sid} onChange={(e) => setSid(e.target.value)} className="input w-auto min-w-64">
        {students.map((x) => <option key={x.id} value={x.id}>{x.class} · {x.name}</option>)}
      </select>
    );
    if (s) {
      title = s.name;
      subtitle = <Link href={`/students/${s.id}`} className="link">כיתה {s.class} · לכרטיס התלמיד</Link>;
      slot = { scope: 'student', ref: s.id, label: s.name };
      const mine = groupLessons(w.lessons.filter((l) => l.student_ids.includes(s.id))).filter((g) => !off('student', s.id, g.day, g.hour));
      cells = fill(mine, { showClasses: false });
      share = [`*המערכת של ${s.name} בחדר מל"א*`, ...mine.map((g) => `• יום ${DAYS[g.day]}, שעה ${g.hour} (${hourTime(g.hour)}): ${g.subject}${g.lessons[0].replaces ? ` — במקום ${g.lessons[0].replaces}` : ''}`)].join('\n');
    }
  }

  if (lens === 'hour') {
    const here = w.lessons.filter((l) => l.day === hd && l.hour === hh);
    const roomOf = (c: string) => here.find((l) => (l.class ?? '').split(/\s+/).includes(c));
    title = 'מה לומדים עכשיו';
    subtitle = `יום ${DAYS[hd]} · שעה ${hh} · ${hourTime(hh)}`;
    share = [`*מה לומדים — יום ${DAYS[hd]}, שעה ${hh}*`, ...classes.map((c) => {
      const r = roomOf(c);
      return `• ${c}: ${r ? `מל"א — ${r.subject}` : w.timetable.find((t) => t.class === c && t.day === hd && t.hour === hh)?.subject ?? '—'}`;
    })].join('\n');
    picker = (
      <div className="space-y-3">
        <div className="seg">
          {SCHOOL_DAYS.map((d) => <button key={d} onClick={() => setHd(d)} className={clsx('seg-item', d === hd && 'seg-item-on')}>{DAYS[d]}</button>)}
        </div>
        <div className="flex flex-wrap gap-1">
          {HOURS.map((h) => (
            <button key={h.n} onClick={() => setHh(h.n)} className={clsx('w-[52px] rounded-md py-1 text-center transition-colors', h.n === hh ? 'bg-ink-800 text-white' : 'bg-white text-ink-600 ring-1 ring-mist-200 hover:ring-ink-300')}>
              <span className={clsx('num block text-base', h.n === hh && 'text-white')}>{h.n}</span>
              <span className="block text-[10px] opacity-70" dir="ltr">{h.from}</span>
            </button>
          ))}
        </div>
      </div>
    );
    body = (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {classes.map((c) => {
          const r = roomOf(c);
          const reg = w.timetable.find((t) => t.class === c && t.day === hd && t.hour === hh);
          const inRoom = r?.status === 'active';
          return (
            <button key={c} onClick={() => { setCls(c); setLens('class'); }} className={clsx('rounded-lg p-3 text-right ring-1 transition', inRoom ? 'bg-teal-500 text-white ring-teal-500' : r?.status === 'attention' ? 'bg-sun-200 ring-sun-400' : 'bg-white ring-mist-200 hover:ring-ink-300')}>
              <div className={clsx('num text-lg', inRoom && 'text-white')}>{c}</div>
              <div className={clsx('mt-1 text-[14px] font-semibold', inRoom ? 'text-white' : 'text-ink-700')}>
                {r ? (inRoom ? r.subject : r.status === 'released' ? 'משוחררים' : 'אין מענה') : reg?.subject ?? '—'}
              </div>
              <div className={clsx('text-[12px]', inRoom ? 'text-teal-50' : 'text-ink-400')}>
                {inRoom ? `בחדר · ${r.teacher ?? ''}` : reg?.teacher?.split(' · ')[0] ?? ''}
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  const exList = exceptions.map((e) => ({ e, l: w.lessons.find((x) => x.id === e.lesson_id) })).filter((x): x is { e: Exception; l: Lesson } => !!x.l);

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">מערכת שעות</div>
          <h1>{title}</h1>
          <div className="mt-1.5 text-[15px] text-ink-500">{subtitle}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-noprint>
          {share && <ShareBar text={share} />}
          {isAdmin && lens === 'room' && (
            <Modal title="מפגש חדש" wide trigger={<button className="btn-accent">מפגש חדש</button>}>
              <LessonForm staff={w.staff} students={w.students} />
            </Modal>
          )}
        </div>
      </header>

      <div className="mb-5 overflow-x-auto pb-1" data-noprint>
        <div className="seg">
          {LENSES.map(([k, l]) => (
            <button key={k} onClick={() => setLens(k)} className={clsx('seg-item whitespace-nowrap', k === lens && 'seg-item-on')}>{l}</button>
          ))}
        </div>
      </div>
      {picker && <div className="mb-7" data-noprint>{picker}</div>}

      {body ?? (
        <div className="panel p-2 sm:p-4">
          <WeekView key={lens + (cls ?? '') + (tid ?? '') + (sid ?? '')} days={SCHOOL_DAYS} cells={cells} today={now.day} nowHour={now.hour} initialDay={init.day} />
        </div>
      )}

      {!body && (
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-400" data-noprint>
          <span><span className="ml-1.5 inline-block h-3 w-3 translate-y-0.5 rounded-sm border-r-[3px] border-teal-500 bg-teal-50" />מפגש בחדר</span>
          {myStaffId && <span><span className="ml-1.5 inline-block h-3 w-3 translate-y-0.5 rounded-sm border-r-[3px] border-ink-800 bg-sun-100" />המפגשים שלך</span>}
          <span><span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-sun-400" />מסומן לבדיקה</span>
          <span><span className="ml-1.5 inline-block h-3 w-3 translate-y-0.5 rounded-sm bg-sun-200" />אין מענה</span>
        </p>
      )}

      {lens === 'room' && exList.length > 0 && (
        <section className="mt-12">
          <h2 className="section-title warm mb-3">ביטולים ב-30 הימים הקרובים</h2>
          <ul className="panel divide-y divide-mist-200 text-[15px]">
            {exList.map(({ e, l }) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span><b>{l.subject}</b> · {l.class} · שעה {l.hour}</span>
                <span className="flex items-center gap-4">
                  <span className="num text-base text-ink-500" dir="ltr">{e.date.slice(8, 10)}.{e.date.slice(5, 7)}</span>
                  {isAdmin && <ConfirmButton className="text-[13px] text-ink-400 hover:text-ink-800" run={() => restoreOnce(e.id)}>החזרה</ConfirmButton>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isAdmin && slot && (
        <details className="mt-12" data-noprint>
          <summary className="cursor-pointer text-[14px] text-ink-400 hover:text-ink-700">אפשרויות נוספות: הסתרת שעות מהמערכת של {slot.label}</summary>
          <SlotOffForm scope={slot.scope} refName={slot.ref} label={slot.label} hidden={w.slotOff.filter((o) => o.scope === slot!.scope && o.ref === slot!.ref).map((o) => ({ day: o.day, hour: o.hour }))} />
        </details>
      )}
    </>
  );
}

function GroupDetail({ g, world: w, isAdmin }: { g: LessonGroup; world: World; isAdmin: boolean }) {
  const list = w.students.filter((s) => g.studentIds.includes(s.id));
  const [date, setDate] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[15px]">
        <div><dt className="eyebrow">מורה</dt><dd className="mt-0.5 font-semibold">{[g.teacher, g.coTeacher].filter(Boolean).join(' ו') || '—'}</dd></div>
        <div><dt className="eyebrow">שעה</dt><dd className="mt-0.5">{g.hour} · <span dir="ltr">{hourTime(g.hour)}</span></dd></div>
        <div><dt className="eyebrow">כיתות</dt><dd className="mt-0.5">{g.classes.join(' ') || '—'}</dd></div>
        <div><dt className="eyebrow">יוצאים משיעור</dt><dd className="mt-0.5">{[...new Set(g.lessons.map((l) => l.replaces).filter(Boolean))].join(' · ') || '—'}</dd></div>
      </dl>
      {g.lessons.some((l) => l.note) && (
        <div className="space-y-1 rounded-lg bg-sun-100 px-4 py-3 text-[14px] text-ink-700">
          {g.lessons.filter((l) => l.note).map((l) => <p key={l.id}><b>{l.class ?? 'כללי'}:</b> {l.note}</p>)}
        </div>
      )}
      <div>
        <div className="eyebrow mb-2">תלמידים ({list.length})</div>
        {list.length ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[15px]">
            {list.map((s) => <li key={s.id}><Link href={`/students/${s.id}`} className="hover:text-teal-600">{s.name}</Link> <span className="text-ink-400">{s.class}</span></li>)}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-400">לא שויכו תלמידים בשמם — כל הקבוצה מהכיתה.</p>
        )}
      </div>
      {isAdmin && (
        <div className="space-y-4 border-t border-mist-200 pt-5">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="ביטול חד-פעמי בתאריך"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></Field>
            <button
              type="button"
              disabled={!date}
              className="btn-secondary"
              onClick={async () => {
                const r = await cancelOnce(g.lessons.map((l) => l.id), date);
                setMsg(r?.error ?? 'סומן כמבוטל בתאריך הזה');
              }}
            >
              ביטול לתאריך
            </button>
          </div>
          {msg && <p className="text-[13px] text-ink-500">{msg}</p>}
          <div>
            <div className="eyebrow mb-2">עריכה לפי כיתה</div>
            <div className="flex flex-wrap gap-2">
              {g.lessons.map((l) => (
                <Modal key={l.id} title={`עריכת מפגש · ${l.class ?? ''}`} wide trigger={<button className="btn-secondary">{l.class ?? 'ללא כיתה'}</button>}>
                  <LessonForm lesson={l} staff={w.staff} students={w.students} />
                </Modal>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
