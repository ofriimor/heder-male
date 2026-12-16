/**
 * "שאלו את החדר" — a deterministic question-answering engine over the room's own data.
 * Runs on the server for signed-in staff only. No external AI service: students' details never leave the app.
 *
 * Understands Hebrew questions about: who teaches what (and to which grade/class), when the room / a teacher is free,
 * the busiest day/hour, who has the most hours or students, what happens at a given time, a teacher / student / class
 * summary, and counts.
 */
import type { World } from './data';
import { groupLessons, type LessonGroup } from './group';
import { cleanSubject, teacherProfile } from './insights';
import { DAYS, HOURS, SCHOOL_DAYS, STUDENT_STATUS, count, gradeOf, hourTime, nowInSchool, sortClasses } from './constants';

export type Answer = {
  text: string;
  /** Rows of a small list: label, detail, optional link */
  rows?: { label: string; detail?: string; href?: string }[];
  /** A small bar chart: label + value (+ optional link) */
  bars?: { label: string; value: number; href?: string }[];
  barUnit?: string;
  /** A day × hour grid of how full the room is */
  grid?: { day: number; hour: number; value: number }[];
  links?: { label: string; href: string }[];
  follow?: string[];
  /** When a short follow-up was expanded, the full question we answered */
  understood?: string;
};

type Facts = { intent: string; p?: Parsed };
export type AskContext = { prev?: string; asked?: string[] };

export const SUGGESTIONS = [
  'מי מלמד אנגלית בשכבה ח?',
  'מתי החדר פנוי ביום שלישי?',
  'איזה יום הכי עמוס?',
  'למי יש הכי הרבה שעות?',
  'מה יש בחדר עכשיו?',
  'כמה תלמידים פעילים יש?',
];

const DAY_WORDS: [RegExp, number][] = [
  [/ראשון|(?:^|\s)יום א['׳]?(?![א-ת])/, 1],
  [/שלישי|(?:^|\s)יום ג['׳]?(?![א-ת])/, 3],
  [/רביעי|(?:^|\s)יום ד['׳]?(?![א-ת])/, 4],
  [/חמישי|(?:^|\s)יום ה['׳]?(?![א-ת])/, 5],
  [/(?:^|[\sב])שני(?![א-ת])|(?:^|\s)יום ב['׳]?(?![א-ת])/, 2],
];
const GRADES = ['ז', 'ח', 'ט'];

const norm = (s: string) =>
  s
    .replace(/[?!.,:;"'׳״]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Hebrew prefixes (ו, ב, ל, ה, מ, ש, כ) that may stick to a word. */
const stripPrefix = (w: string) => w.replace(/^(?:ו?(?:ש|ב|ל|ה|מ|כ)?)(?=[א-ת]{2})/, '');

type Parsed = {
  raw: string;
  t: string;
  day?: number;
  hour?: number;
  now: boolean;
  today: boolean;
  tomorrow: boolean;
  grade?: string;
  cls?: string;
  subject?: string;
  teacherId?: string;
  studentId?: string;
  ambiguous?: string[];
  studentTwins?: string[];
};

function parse(w: World, raw: string): Parsed {
  const t = norm(raw);
  const p: Parsed = { raw, t, now: /עכשיו|כרגע|ברגע זה/.test(t), today: /היום/.test(t), tomorrow: /מחר/.test(t) };
  p.day = DAY_WORDS.find(([re]) => re.test(t))?.[1];
  const h = t.match(/שעה\s*(\d)(?!\d)/) ?? t.match(/(?:^|\s)(\d)(?!\d)(?:\s|$)/);
  if (h) p.hour = Number(h[1]);
  const school = nowInSchool();
  if (!p.day && (p.today || p.now)) p.day = school.day;
  if (!p.day && p.tomorrow) p.day = school.day >= 5 ? 1 : school.day + 1;
  if (p.now && !p.hour && school.hour) p.hour = school.hour;

  const classes = [...new Set([...w.timetable.map((x) => x.class), ...w.students.map((s) => s.class), ...(w.classInfo ?? []).map((c) => c.class)])];
  const compact = raw.replace(/["'׳״]/g, '');
  p.cls = classes
    .filter((c) => /\d/.test(c))
    .sort((a, b) => b.length - a.length)
    .find((c) => new RegExp(`(?:^|[\\sב])${c}(?!\\d)`).test(compact));
  const g = compact.match(/שכב(?:ה|ת)\s*([זחט])(?![א-ת])/) ?? compact.match(/כיתות\s*([זחט])(?![א-ת\d])/) ?? compact.match(/(?:^|\s)ב?([זחט])(?:\s|$)/);
  if (g && !p.cls) p.grade = g[1];

  // Subjects known to the room and to the class timetables
  const subjects = new Set<string>();
  for (const l of w.lessons) subjects.add(cleanSubject(l.subject));
  for (const x of w.timetable) for (const s of x.subject.split(/\s*\/\s*/)) subjects.add(cleanSubject(s));
  const words = t.split(' ').map(stripPrefix);
  const subjList = [...subjects].filter((s) => s.length > 1).sort((a, b) => b.length - a.length);
  p.subject =
    subjList.find((s) => t.includes(s)) ??
    subjList.find((s) => words.some((wd) => wd.length > 2 && (s === wd || s.split(/[\s/]+/).includes(wd))));

  // People: a full name (staff, then students) beats a first name; same names are asked about, never guessed.
  const full = <T extends { name: string }>(list: T[]) => list.filter((x) => t.includes(norm(x.name)));
  const first = <T extends { name: string }>(list: T[]) =>
    list.filter((x) => {
      const f = norm(x.name).split(' ')[0];
      return f.length > 1 && words.includes(f);
    });
  const pool = w.students.filter((s) => s.status !== 'inactive');
  const pickStudent = (hits: typeof pool) => {
    const byClass = hits.filter((s) => compact.includes(s.class));
    if (byClass.length === 1) return void (p.studentId = byClass[0].id);
    if (hits.length === 1) return void (p.studentId = hits[0].id);
    p.studentTwins = hits.map((s) => `${s.name} ${s.class}`);
  };
  const staffFull = full(w.staff);
  const studentFull = full(pool);
  const longest = (l: { name: string }[]) => Math.max(0, ...l.map((x) => norm(x.name).length));
  if (staffFull.length && longest(staffFull) >= longest(studentFull)) p.teacherId = staffFull.sort((a, b) => b.name.length - a.name.length)[0].id;
  else if (studentFull.length) {
    const L = longest(studentFull);
    pickStudent(studentFull.filter((s) => norm(s.name).length === L));
  }
  else {
    const sf = first(w.staff);
    if (sf.length === 1) p.teacherId = sf[0].id;
    else if (sf.length > 1) p.ambiguous = sf.map((x) => x.name);
    else {
      const pf = first(pool);
      if (pf.length) pickStudent(pf);
    }
  }
  // A subject word that is also a person's name ("שפה") — prefer the person only if a verb about people is present
  return p;
}

const inClassOrGrade = (classes: string[], p: Parsed) =>
  p.cls ? classes.includes(p.cls) : p.grade ? classes.some((c) => gradeOf(c) === p.grade) : true;

const slotName = (d: number, h: number) => `יום ${DAYS[d]}, שעה ${h} (${hourTime(h).split('–')[0]})`;
const groupLine = (g: LessonGroup) => ({
  label: `${g.subject}${g.teacher ? ` · ${g.teacher}` : ''}`,
  detail: [g.classes.join(' '), count(g.studentIds.length, 'תלמיד/ה אחד/ת', 'תלמידים')].filter(Boolean).join(' · '),
  href: `/schedule?lens=hour&d=${g.day}&h=${g.hour}`,
});

function core(w: World, raw: string, meStaffId: string | null, o: Facts): Answer {
  const p = parse(w, raw);
  o.p = p;
  const t = p.t;
  if (!t) return help();
  const active = groupLessons(w.lessons.filter((l) => l.status === 'active'));
  const teacher = p.teacherId ? w.staff.find((s) => s.id === p.teacherId) : undefined;
  const student = p.studentId ? w.students.find((s) => s.id === p.studentId) : undefined;
  const me = /אני|שלי|לי(?![א-ת])/.test(t) && meStaffId ? w.staff.find((s) => s.id === meStaffId) : undefined;
  const who = teacher ?? me;

  if (p.ambiguous && !teacher) {
    return { text: `יש כמה אנשי צוות בשם הזה. למי התכוונת?`, follow: p.ambiguous.map((n) => raw.replace(new RegExp(n.split(' ')[0]), n)) };
  }
  if (p.studentTwins) return { text: 'יש כמה תלמידים בשם הזה. באיזו כיתה?', follow: p.studentTwins };
  if (/מחנך|מחנכת|מחנכים/.test(t) && (p.cls || p.grade)) {
    o.intent = 'homeroom';
    const list = (w.classInfo ?? []).filter((c) => (p.cls ? c.class === p.cls : gradeOf(c.class) === p.grade)).sort((a, b) => sortClasses(a.class, b.class));
    if (list.length)
      return {
        text: list.length === 1 ? `המחנך/ת של ${list[0].class}: ${list[0].homeroom ?? 'לא ידוע'}${list[0].room ? ` · חדר ${list[0].room}` : ''}.` : `המחנכים בשכבה ${p.grade}:`,
        rows: list.length > 1 ? list.map((c) => ({ label: c.class, detail: [c.homeroom, c.room && `חדר ${c.room}`].filter(Boolean).join(' · '), href: `/schedule?lens=class&v=${encodeURIComponent(c.class)}` })) : undefined,
      };
  }
  const isFree = /פנוי|ריק|חופשי|אין\s+(?:שיעור|מפגש|כלום)/.test(t);
  const isBusiest = /עמוס|הכי מלא|הכי הרבה מפגשים|לחוץ/.test(t);
  const isRanking = /הכי\s+(?:הרבה|מעט|פחות)|מי\s+(?:מלמד|עובד)\s+הכי|דירוג|הכי\s+הרבה\s+שעות/.test(t);
  const isWhoTeaches = /מי\s+(?:מלמד|מלמדת|מלמדים|מעביר|מעבירה|נותן|נותנת|אחראי)/.test(t) || /מורה\s+ל/.test(t);
  const isCount = /^כמה|\sכמה\s/.test(t);
  const isWhat = /מה\s+(?:יש|קורה|לומדים|מתקיים)|מי\s+בחדר|מי\s+נמצא/.test(t);

  // ---------- Free time ----------
  if (isFree) {
    o.intent = 'free';
    const busy = new Set((who ? active.filter((g) => g.teacher === who.name || g.coTeacher === who.name) : active).map((g) => `${g.day}-${g.hour}`));
    const days = p.day ? [p.day] : SCHOOL_DAYS;
    const free = days.flatMap((d) => HOURS.filter((h) => h.n <= 8 && !busy.has(`${d}-${h.n}`)).map((h) => ({ d, h: h.n })));
    const subject = who ? `ל${who.name}` : 'בחדר';
    if (!free.length) return { text: `אין שעה פנויה ${subject}${p.day ? ` ביום ${DAYS[p.day]}` : ''} בשעות 1–8.` };
    const byDay = days
      .map((d) => ({ d, hours: free.filter((x) => x.d === d).map((x) => x.h) }))
      .filter((x) => x.hours.length);
    return {
      text: who
        ? `השעות שבהן ${who.name} לא משובץ/ת בחדר${p.day ? ` ביום ${DAYS[p.day]}` : ''}:`
        : `השעות שבהן אין אף מפגש בחדר${p.day ? ` ביום ${DAYS[p.day]}` : ' השבוע'}:`,
      rows: byDay.map((x) => ({ label: `יום ${DAYS[x.d]}`, detail: `שעות ${x.hours.join(', ')}`, href: `/schedule?day=${x.d}` })),
      follow: ['איזה יום הכי עמוס?', 'מה יש בחדר עכשיו?'],
    };
  }

  // ---------- Busiest day / hour ----------
  if (isBusiest) {
    o.intent = 'busiest';
    if (/שעה/.test(t) && !p.hour) {
      const per = HOURS.map((h) => {
        const gs = active.filter((g) => g.hour === h.n && (!p.day || g.day === p.day));
        return { h: h.n, n: gs.length, s: new Set(gs.flatMap((g) => g.studentIds)).size };
      }).filter((x) => x.n);
      const top = [...per].sort((a, b) => b.s - a.s || b.n - a.n)[0];
      return {
        text: `השעה העמוסה ביותר${p.day ? ` ביום ${DAYS[p.day]}` : ' בשבוע'} היא שעה ${top.h}: ${count(top.n, 'מפגש אחד', 'מפגשים')}, ${count(top.s, 'תלמיד/ה אחד/ת', 'תלמידים')}.`,
        bars: per.map((x) => ({ label: `שעה ${x.h}`, value: x.s })),
        barUnit: 'תלמידים',
      };
    }
    const per = SCHOOL_DAYS.map((d) => {
      const gs = active.filter((g) => g.day === d);
      return { d, n: gs.length, s: gs.reduce((a, g) => a + g.studentIds.length, 0) };
    });
    const top = [...per].sort((a, b) => b.n - a.n || b.s - a.s)[0];
    const calm = [...per].sort((a, b) => a.n - b.n)[0];
    return {
      text: `היום העמוס ביותר הוא יום ${DAYS[top.d]}: ${count(top.n, 'מפגש אחד', 'מפגשים')} ו-${top.s} שיבוצי תלמידים. הרגוע ביותר: יום ${DAYS[calm.d]} (${count(calm.n, 'מפגש אחד', 'מפגשים')}).`,
      bars: per.map((x) => ({ label: `יום ${DAYS[x.d]}`, value: x.n, href: `/schedule?day=${x.d}` })),
      barUnit: 'מפגשים',
      grid: SCHOOL_DAYS.flatMap((d) => HOURS.map((h) => ({ day: d, hour: h.n, value: active.filter((g) => g.day === d && g.hour === h.n).length }))),
      follow: ['איזו שעה הכי עמוסה?', 'מתי החדר פנוי?'],
    };
  }

  // ---------- Teacher ranking ----------
  if (isRanking || (/למי|מי/.test(t) && /שעות|תלמידים/.test(t) && /הכי/.test(t))) {
    o.intent = 'ranking';
    const byStudents = /תלמידים/.test(t);
    const fewest = /מעט|פחות/.test(t);
    const rows = w.staff
      .filter((s) => s.kind !== 'management')
      .map((s) => ({ s, p: teacherProfile(w, s) }))
      .filter((x) => x.p.slots > 0)
      .map((x) => ({ id: x.s.id, name: x.s.name, v: byStudents ? x.p.studentIds.length : x.p.slots }))
      .sort((a, b) => (fewest ? a.v - b.v : b.v - a.v));
    const top = rows[0];
    if (!top) return { text: 'אין עדיין מפגשים משובצים.' };
    const unit = byStudents ? 'תלמידים' : 'שעות';
    return {
      text: `${fewest ? 'הכי מעט' : 'הכי הרבה'} ${unit} בחדר: ${top.name}, ${top.v} ${unit}${byStudents ? '' : ' בשבוע'}.`,
      bars: rows.map((x) => ({ label: x.name, value: x.v, href: `/teachers/${x.id}` })),
      barUnit: byStudents ? 'תלמידים' : 'שעות בשבוע',
      follow: [byStudents ? 'למי יש הכי הרבה שעות?' : 'למי יש הכי הרבה תלמידים?'],
    };
  }

  // ---------- Who teaches X (in grade / class) ----------
  if (isWhoTeaches || (p.subject && (p.grade || p.cls) && !isWhat && !isCount)) {
    o.intent = 'who_teaches';
    if (!p.subject) return { text: 'איזה מקצוע? למשל: "מי מלמד אנגלית בשכבה ח?"', follow: ['מי מלמד מתמטיקה בשכבה ז?'] };
    const subj = p.subject;
    const room = active.filter((g) => cleanSubject(g.subject).includes(subj) && inClassOrGrade(g.classes, p));
    const roomTeachers = new Map<string, { classes: Set<string>; slots: number }>();
    for (const g of room)
      for (const n of [g.teacher, g.coTeacher])
        if (n) {
          const e = roomTeachers.get(n) ?? { classes: new Set(), slots: 0 };
          g.classes.filter((c) => inClassOrGrade([c], p)).forEach((c) => e.classes.add(c));
          e.slots++;
          roomTeachers.set(n, e);
        }
    const school = new Map<string, Set<string>>();
    for (const x of w.timetable)
      if (x.subject.includes(subj) && x.teacher && inClassOrGrade([x.class], p))
        for (const n of x.teacher.split(/\s*[·,]\s*/)) school.set(n, (school.get(n) ?? new Set()).add(x.class));
    const scope = p.cls ? ` בכיתה ${p.cls}` : p.grade ? ` בשכבה ${p.grade}` : '';
    if (!roomTeachers.size && !school.size) return { text: `לא מצאתי מי מלמד ${subj}${scope}.`, follow: SUGGESTIONS.slice(1, 3) };
    const staffId = (n: string) => w.staff.find((s) => s.name === n)?.id;
    const rows = [
      ...[...roomTeachers].map(([n, e]) => ({
        label: n,
        detail: `בחדר מל"א · ${[...e.classes].sort(sortClasses).join(' ') || 'כל הכיתות'} · ${count(e.slots, 'שעה אחת', 'שעות')} בשבוע`,
        href: staffId(n) ? `/teachers/${staffId(n)}` : undefined,
      })),
      ...[...school].filter(([n]) => !roomTeachers.has(n)).map(([n, c]) => ({ label: n, detail: `בכיתה · ${[...c].sort(sortClasses).join(' ')}` })),
    ];
    const names = rows.map((r) => r.label);
    return {
      text: `${subj}${scope}: ${names.length === 1 ? names[0] : names.slice(0, -1).join(', ') + ' ו' + names.at(-1)}.`,
      rows,
    };
  }

  // ---------- What happens at a time ----------
  if (isWhat || (p.day && p.hour && !teacher && !student && !p.cls)) {
    o.intent = 'what';
    const d = p.day ?? nowInSchool().day;
    if (!SCHOOL_DAYS.includes(d)) return { text: 'היום אין לימודים.' };
    if (p.hour) {
      const gs = active.filter((g) => g.day === d && g.hour === p.hour && inClassOrGrade(g.classes.length ? g.classes : ['*'], p));
      if (!gs.length) return { text: `ב${slotName(d, p.hour)} החדר פנוי.`, links: [{ label: 'מה לומדת כל כיתה בשעה הזו', href: `/schedule?lens=hour&d=${d}&h=${p.hour}` }] };
      return {
        text: `ב${slotName(d, p.hour)} יש בחדר ${count(gs.length, 'מפגש אחד', 'מפגשים')}, ${count(new Set(gs.flatMap((g) => g.studentIds)).size, 'תלמיד/ה אחד/ת', 'תלמידים')}:`,
        rows: gs.map(groupLine),
      };
    }
    if (p.now) return { text: 'עכשיו לא מתקיימת שעת לימוד.', follow: ['מה יש בחדר מחר?'] };
    const gs = active.filter((g) => g.day === d);
    return {
      text: `ביום ${DAYS[d]} יש בחדר ${count(gs.length, 'מפגש אחד', 'מפגשים')}:`,
      rows: gs.map((g) => ({ ...groupLine(g), label: `שעה ${g.hour} · ${groupLine(g).label}` })),
      links: [{ label: `יום ${DAYS[d]} במערכת`, href: `/schedule?day=${d}` }],
    };
  }

  // ---------- Counts ----------
  if (isCount) {
    o.intent = 'count';
    if (/מורים|צוות|אנשי/.test(t)) {
      const room = w.staff.filter((s) => s.kind !== 'management');
      return { text: `בצוות החדר ${room.length} מורים, ועוד ${w.staff.length - room.length} בהנהלה ובפיקוח.` };
    }
    if (/מפגשים|שעות|שיעורים/.test(t)) {
      const slots = new Set(active.map((g) => `${g.day}-${g.hour}`)).size;
      return { text: `בשבוע יש בחדר ${active.length} מפגשים ב-${slots} שעות שונות.` };
    }
    let list = w.students;
    if (p.cls) list = list.filter((s) => s.class === p.cls);
    else if (p.grade) list = list.filter((s) => gradeOf(s.class) === p.grade);
    if (who) {
      const ids = new Set(teacherProfile(w, who).studentIds);
      list = list.filter((s) => ids.has(s.id));
    }
    const status = Object.entries(STUDENT_STATUS).find(([, he]) => t.includes(he.replace('/ה', '').replace('/ת', '')))?.[0] ?? (/פעיל/.test(t) ? 'active' : undefined);
    const by = Object.entries(STUDENT_STATUS)
      .map(([k, he]) => ({ label: he, value: list.filter((s) => s.status === k).length, href: `/students?st=${k}` }))
      .filter((x) => x.value);
    const scope = who ? ` אצל ${who.name}` : p.cls ? ` בכיתה ${p.cls}` : p.grade ? ` בשכבה ${p.grade}` : '';
    if (status) {
      const n = list.filter((s) => s.status === status).length;
      const PLURAL: Record<string, string> = { active: 'פעילים', candidate: 'מועמדים', review: 'בבדיקה', woodwork_only: 'בנגרות בלבד', inactive: 'לא פעילים' };
      return { text: `${n} תלמידים ${PLURAL[status]}${scope}.`, bars: by, barUnit: 'תלמידים' };
    }
    return { text: `${list.length} תלמידים${scope}.`, bars: by, barUnit: 'תלמידים' };
  }

  // ---------- A person or class, named on its own ----------
  if (who) {
    o.intent = 'teacher';
    const pr = teacherProfile(w, who);
    const days = pr.days.map((d) => DAYS[d]).join(', ');
    const gs = p.day ? pr.groups.filter((g) => g.day === p.day) : pr.groups;
    return {
      text: pr.slots
        ? `${who.name}${pr.subjects.length ? ` (${pr.subjects.join(', ')})` : ''}: ${count(pr.slots, 'שעה אחת', 'שעות')} בחדר בשבוע, ${count(pr.studentIds.length, 'תלמיד/ה אחד/ת', 'תלמידים')} מ-${count(pr.classes.length, 'כיתה אחת', 'כיתות')}. ימים: ${days}.`
        : `ל${who.name} אין מפגשים משובצים בחדר.`,
      rows: gs.map((g) => ({ ...groupLine(g), label: `יום ${DAYS[g.day]}, שעה ${g.hour} · ${g.subject}` })),
      links: [{ label: `העמוד של ${who.name}`, href: `/teachers/${who.id}` }],
      follow: [`מתי ${who.name.split(' ')[0]} פנוי/ה?`],
    };
  }
  if (student) {
    o.intent = 'student';
    const gs = active.filter((g) => g.studentIds.includes(student.id));
    return {
      text: gs.length
        ? `${student.name} (${student.class}) מגיע/ה לחדר ${count(new Set(gs.map((g) => `${g.day}-${g.hour}`)).size, 'פעם אחת', 'פעמים')} בשבוע:`
        : `${student.name} (${student.class}) עדיין לא משובץ/ת בחדר. סטטוס: ${STUDENT_STATUS[student.status]}.`,
      rows: gs.map((g) => ({ ...groupLine(g), label: `יום ${DAYS[g.day]}, שעה ${g.hour} · ${g.subject}`, detail: g.teacher ?? undefined })),
      links: [{ label: `הכרטיס של ${student.name}`, href: `/students/${student.id}` }],
    };
  }
  if (p.cls) {
    o.intent = 'class';
    const gs = active.filter((g) => g.classes.includes(p.cls!));
    const info = w.classInfo?.find((c) => c.class === p.cls);
    return {
      text: `כיתה ${p.cls}${info?.homeroom ? ` (מחנך/ת: ${info.homeroom})` : ''}: ${count(new Set(gs.map((g) => `${g.day}-${g.hour}`)).size, 'שעה אחת', 'שעות')} בחדר בשבוע.`,
      rows: gs.map((g) => ({ ...groupLine(g), label: `יום ${DAYS[g.day]}, שעה ${g.hour} · ${g.subject}` })),
      links: [{ label: `המערכת של ${p.cls}`, href: `/schedule?lens=class&v=${encodeURIComponent(p.cls)}` }],
    };
  }
  if (p.subject) {
    o.intent = 'subject';
    const gs = active.filter((g) => cleanSubject(g.subject).includes(p.subject!) && inClassOrGrade(g.classes, p));
    if (gs.length)
      return {
        text: `${p.subject} בחדר: ${count(gs.length, 'מפגש אחד', 'מפגשים')} בשבוע.`,
        rows: gs.map((g) => ({ ...groupLine(g), label: `יום ${DAYS[g.day]}, שעה ${g.hour} · ${g.teacher ?? ''}` })),
      };
  }
  if (p.day && !p.hour) return core(w, `מה יש ביום ${DAYS[p.day]}`, meStaffId, o);
  return help(true);
}

/**
 * Answers a question. Within a conversation it also
 * - understands short follow-ups ("ובשכבה ט?", "וביום שני?", "ולהודיה?") by reusing the previous question, and
 * - suggests related next questions, skipping ones already asked.
 */
export function answer(w: World, raw: string, meStaffId: string | null, ctx: AskContext = {}): Answer {
  let q = raw.trim();
  if (ctx.prev && isFollowUp(w, q)) q = mergeFollowUp(w, ctx.prev, q);
  const o: Facts = { intent: '' };
  const a = core(w, q, meStaffId, o);
  const asked = new Set([...(ctx.asked ?? []), raw, q].map((x) => norm(x)));
  const related = suggest(w, o, a).filter((s) => !asked.has(norm(s)));
  const follow = [...new Set([...related, ...(a.follow ?? [])])].filter((s) => !asked.has(norm(s))).slice(0, 4);
  return { ...a, follow: follow.length ? follow : a.follow, understood: q !== raw ? q : undefined };
}

/** A short message that only changes one detail of the previous question. */
function isFollowUp(w: World, q: string) {
  const t = norm(q);
  if (t.split(' ').length > 5) return false;
  const p = parse(w, q);
  const hasIntent = /מי|מה|מתי|כמה|איזה|איזו|למי|פנוי|עמוס|הכי/.test(t.replace(/^ו/, ''));
  const startsWithAnd = /^ו/.test(t) || /^(ומה|ומי|ובשכבה|וביום|ובכיתה|ול)/.test(t);
  const hasEntity = !!(p.grade || p.cls || p.day || p.hour || p.teacherId || p.subject);
  return hasEntity && (startsWithAnd || !hasIntent);
}

function mergeFollowUp(w: World, prev: string, q: string) {
  const pp = parse(w, prev);
  const p = parse(w, q);
  let m = prev;
  const swap = (re: RegExp, val: string) => (re.test(m) ? (m = m.replace(re, val)) : (m = `${m.replace(/[?؟\s]+$/, '')} ${val}`));
  if (p.grade) swap(/(?:ב)?שכב(?:ה|ת)\s*[זחט](?![א-ת])/, `בשכבה ${p.grade}`);
  if (p.cls) pp.cls ? (m = m.replace(pp.cls, p.cls)) : swap(/(?:ב)?שכב(?:ה|ת)\s*[זחט](?![א-ת])/, `ב${p.cls}`);
  if (p.day) pp.day ? (m = m.replace(new RegExp(DAYS[pp.day]), DAYS[p.day])) : (m = `${m.replace(/[?\s]+$/, '')} ביום ${DAYS[p.day]}`);
  if (p.hour) pp.hour ? (m = m.replace(/שעה\s*\d/, `שעה ${p.hour}`)) : (m = `${m.replace(/[?\s]+$/, '')} שעה ${p.hour}`);
  if (p.subject && pp.subject && p.subject !== pp.subject) m = m.replace(pp.subject, p.subject);
  if (p.teacherId && pp.teacherId && p.teacherId !== pp.teacherId) {
    const a = w.staff.find((s) => s.id === pp.teacherId)!;
    const b = w.staff.find((s) => s.id === p.teacherId)!;
    m = m.replace(norm(a.name), b.name).replace(norm(a.name).split(' ')[0], b.name);
  }
  return m.trim().replace(/\?*$/, '?');
}

/** Next questions that build on what was just asked — always ones the engine can answer. */
function suggest(w: World, o: Facts, a: Answer): string[] {
  const p = o.p;
  if (!p) return [];
  const otherGrade = GRADES.find((g) => g !== (p.grade ?? (p.cls ? gradeOf(p.cls) : '')));
  const nextDay = (d?: number) => SCHOOL_DAYS[((d ?? 1) % 5)];
  const firstName = (n?: string | null) => (n ?? '').split(' ')[0];
  const teacherName = p.teacherId ? w.staff.find((s) => s.id === p.teacherId)?.name : undefined;
  const topBar = a.bars?.[0]?.label;
  const firstRow = a.rows?.[0]?.label;
  switch (o.intent) {
    case 'who_teaches': {
      const t1 = firstRow && w.staff.some((s) => s.name === firstRow) ? firstRow : undefined;
      return [
        t1 && `מתי ${t1} פנוי/ה?`,
        t1 && `כמה תלמידים יש ל${t1}?`,
        p.subject && otherGrade && `מי מלמד ${p.subject} בשכבה ${otherGrade}?`,
        p.subject && `${p.subject}`,
      ].filter(Boolean) as string[];
    }
    case 'free':
      return teacherName
        ? [`${teacherName}`, `כמה תלמידים יש ל${teacherName}?`, 'מתי החדר פנוי?']
        : [p.day ? `מה יש בחדר ביום ${DAYS[p.day]}?` : 'מה יש בחדר עכשיו?', p.day ? `מתי החדר פנוי ביום ${DAYS[nextDay(p.day)]}?` : 'מתי החדר פנוי ביום ראשון?', 'איזה יום הכי עמוס?'];
    case 'busiest': {
      const day = topBar && /^יום /.test(topBar) ? topBar.replace('יום ', '') : undefined;
      return [/שעה/.test(p.t) ? 'איזה יום הכי עמוס?' : 'איזו שעה הכי עמוסה?', day && `מה יש בחדר ביום ${day}?`, 'מתי החדר פנוי?', 'למי יש הכי הרבה שעות?'].filter(Boolean) as string[];
    }
    case 'ranking': {
      const byStudents = /תלמידים/.test(p.t);
      return [byStudents ? 'למי יש הכי הרבה שעות?' : 'למי יש הכי הרבה תלמידים?', topBar && `מתי ${topBar} פנוי/ה?`, topBar && `${topBar}`, /מעט|פחות/.test(p.t) ? 'למי יש הכי הרבה שעות?' : 'למי יש הכי מעט שעות?'].filter(Boolean) as string[];
    }
    case 'what': {
      const d = p.day ?? nowInSchool().day;
      return [p.hour && p.hour < 9 ? `מה יש בחדר ביום ${DAYS[d]} שעה ${p.hour + 1}?` : undefined, `מתי החדר פנוי ביום ${DAYS[d]}?`, 'איזה יום הכי עמוס?'].filter(Boolean) as string[];
    }
    case 'count':
      return [
        p.grade ? `כמה תלמידים בשכבה ${otherGrade}?` : 'כמה תלמידים בשכבה ח?',
        /מועמד/.test(p.t) ? 'כמה תלמידים פעילים יש?' : 'כמה מועמדים יש?',
        'למי יש הכי הרבה תלמידים?',
      ];
    case 'teacher':
      return teacherName ? [`מתי ${teacherName} פנוי/ה?`, `כמה תלמידים יש ל${teacherName}?`, 'למי יש הכי הרבה שעות?'] : [];
    case 'student': {
      const s = w.students.find((x) => x.id === p.studentId);
      return s ? [`${s.class}`, `מי המחנך של ${s.class}?`] : [];
    }
    case 'class':
      return p.cls ? [`מי המחנך של ${p.cls}?`, `כמה תלמידים בכיתה ${p.cls}?`, `מי מלמד אנגלית ב${p.cls}?`] : [];
    case 'homeroom':
      return p.cls ? [`${p.cls}`, `כמה תלמידים בכיתה ${p.cls}?`] : p.grade ? [`מחנכים בשכבה ${otherGrade}`, `כמה תלמידים בשכבה ${p.grade}?`] : [];
    case 'subject':
      return p.subject ? [`מי מלמד ${p.subject} בשכבה ז?`, `מי מלמד ${p.subject} בשכבה ח?`] : [];
    default:
      return [];
  }
  void firstName;
}

function help(missed = false): Answer {
  return {
    text: missed
      ? 'לא הצלחתי להבין את השאלה. אפשר לשאול על מורים, מקצועות, כיתות, שעות ותלמידים, למשל:'
      : 'אפשר לשאול על מורים, מקצועות, כיתות, שעות ותלמידים, למשל:',
    follow: SUGGESTIONS,
  };
}
