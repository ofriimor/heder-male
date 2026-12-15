import type { Lesson } from './data';
import { sortClasses } from './constants';

/** Lessons of one teacher + subject in one slot, shown as a single block. */
export type LessonGroup = {
  key: string;
  day: number;
  hour: number;
  subject: string;
  teacher: string | null;
  coTeacher: string | null;
  classes: string[];
  lessons: Lesson[];
  studentIds: string[];
  status: string;
  needsCheck: boolean;
};

export function groupLessons(lessons: Lesson[]): LessonGroup[] {
  const map = new Map<string, LessonGroup>();
  for (const l of lessons) {
    const key = `${l.day}-${l.hour}-${l.teacher_id ?? 'none'}-${l.co_teacher_id ?? ''}-${l.subject}-${l.status}`;
    let g = map.get(key);
    if (!g) {
      g = {
        key,
        day: l.day,
        hour: l.hour,
        subject: l.subject.replace(/\s*\(החל מ[^)]*\)/g, '').trim(),
        teacher: l.teacher ?? null,
        coTeacher: l.co_teacher ?? null,
        classes: [],
        lessons: [],
        studentIds: [],
        status: l.status,
        needsCheck: false,
      };
      map.set(key, g);
    }
    g.lessons.push(l);
    if (l.class) for (const c of l.class.split(/\s+/)) if (!g.classes.includes(c)) g.classes.push(c);
    for (const s of l.student_ids) if (!g.studentIds.includes(s)) g.studentIds.push(s);
    g.needsCheck ||= l.needs_check || l.status === 'attention';
  }
  return [...map.values()]
    .map((g) => ({ ...g, classes: g.classes.sort(sortClasses) }))
    .sort((a, b) => a.day - b.day || a.hour - b.hour || (a.teacher ?? '').localeCompare(b.teacher ?? '', 'he'));
}

export const isRoomLesson = (l: { status: string }) => l.status === 'active';
