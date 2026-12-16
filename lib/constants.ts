export const DAYS: Record<number, string> = {
  1: 'ראשון',
  2: 'שני',
  3: 'שלישי',
  4: 'רביעי',
  5: 'חמישי',
  6: 'שישי',
};
export const SCHOOL_DAYS = [1, 2, 3, 4, 5];
export const DAY_LETTER = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו'];

// Bell schedule — from the room's timetable file. Edit here if it changes.
export const HOURS: { n: number; from: string; to: string }[] = [
  { n: 1, from: '08:15', to: '09:00' },
  { n: 2, from: '09:00', to: '09:45' },
  { n: 3, from: '10:00', to: '10:45' },
  { n: 4, from: '10:45', to: '11:30' },
  { n: 5, from: '11:50', to: '12:35' },
  { n: 6, from: '12:40', to: '13:25' },
  { n: 7, from: '13:35', to: '14:20' },
  { n: 8, from: '14:25', to: '15:10' },
  { n: 9, from: '15:20', to: '16:00' },
];
export const HOUR_NAMES = ['', 'ראשונה', 'שנייה', 'שלישית', 'רביעית', 'חמישית', 'שישית', 'שביעית', 'שמינית', 'תשיעית'];
export const hourLabel = (n: number) => {
  const h = HOURS.find((x) => x.n === n);
  return h ? `שעה ${n} · ${h.from}–${h.to}` : `שעה ${n}`;
};
export const hourTime = (n: number) => {
  const h = HOURS.find((x) => x.n === n);
  return h ? `${h.from}–${h.to}` : '';
};

export const STUDENT_STATUS: Record<string, string> = {
  active: 'פעיל/ה',
  candidate: 'מועמד/ת',
  review: 'בבדיקה',
  woodwork_only: 'נגרות בלבד',
  inactive: 'לא פעיל/ה',
};
export const SCHEDULE_TYPE: Record<string, string> = { regular: 'רגילה', personal: 'אישית' };
export const LESSON_STATUS: Record<string, string> = {
  active: 'פעיל',
  attention: 'אין מענה',
  released: 'משוחררים',
  cancelled: 'בוטל',
};
export const TASK_STATUS: Record<string, string> = { open: 'פתוחה', in_progress: 'בטיפול', done: 'בוצעה' };
export const TASK_CATEGORY: Record<string, string> = { general: 'כללי', purchases: 'רכש', design: 'עיצוב החדר' };
export const TRACK_TYPES = ['שיחה', 'תצפית', 'שיחה עם הורים', 'ישיבת צוות', 'הישג', 'אחר'];
export const NOT_HAPPENED_REASONS = ['מורה חסר/ה', 'אירוע בית ספרי', 'טיול / יום מיוחד', 'מבחן', 'תלמידים לא הגיעו'];
export const DOC_CATEGORIES = [
  'מצגות וחוברות',
  'מערכות ולוחות זמנים',
  'טפסים ותיעוד',
  'עדכוני צוות',
  'מסמכי תוכנית',
  'עיצוב החדר',
];
export const DOC_KINDS: Record<string, string> = {
  link: 'קישור',
  doc: 'מסמך',
  sheet: 'גיליון',
  slides: 'מצגת',
  pdf: 'PDF',
  text: 'טקסט',
};
export const ROLE_LABEL: Record<string, string> = { manager: 'אדמין', staff: 'צוות', viewer: 'צפייה בלבד' };

/** Current day (1=Sunday) and period in Israel time. */
export function nowInSchool(d = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const wd = parts.find((p) => p.type === 'weekday')!.value;
  const hh = parts.find((p) => p.type === 'hour')!.value;
  const mm = parts.find((p) => p.type === 'minute')!.value;
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd) + 1;
  const t = `${hh}:${mm}`;
  const cur = HOURS.find((h) => t >= h.from && t < h.to);
  const next = HOURS.find((h) => h.from > t);
  return { day, time: t, hour: cur?.n ?? null, nextHour: next?.n ?? null };
}

export function todayISO(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(d);
}
export function dayOfISO(iso: string) {
  return new Date(iso + 'T12:00:00Z').getUTCDay() + 1;
}
export function gradeOf(cls: string | null | undefined) {
  return cls ? cls.replace(/[0-9\s'"]/g, '') : '';
}
export function sortClasses(a: string, b: string) {
  return a.localeCompare(b, 'he', { numeric: true });
}

/** Hebrew count phrase: n=1 → singular form, otherwise "n plural". */
export const count = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/** The school this deployment serves. */
export const SCHOOL = { name: 'איש שלום', kind: 'שש־שנתי', town: 'כפר יונה' };

const HEB_ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const HEB_TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const HEB_HUNDREDS = ['', 'ק', 'ר', 'ש', 'ת', 'תק', 'תר', 'תש', 'תת', 'תתק'];
/** Hebrew numerals for 1–999, with gershayim (e.g. 787 → תשפ״ז). */
export function hebrewNumber(n: number) {
  let s = HEB_HUNDREDS[Math.floor(n / 100)];
  let rest = n % 100;
  if (rest === 15) s += 'טו';
  else if (rest === 16) s += 'טז';
  else s += HEB_TENS[Math.floor(rest / 10)] + HEB_ONES[rest % 10];
  rest = 0;
  return s.length > 1 ? `${s.slice(0, -1)}״${s.slice(-1)}` : `${s}׳`;
}
/** The Hebrew school year: a year starting in September belongs to the Hebrew year that begins that autumn. */
export function schoolYear(d = new Date()) {
  const [y, m] = todayISO(d).split('-').map(Number);
  const heb = (m >= 8 ? y + 1 : y) + 3760;
  return hebrewNumber(heb % 1000);
}
