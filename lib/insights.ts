import type { Lesson, Staff, Student, World } from './data';
import { groupLessons, type LessonGroup } from './group';
import { sortClasses } from './constants';

/** Derived facts about one teacher: what, whom, when. Computed from the room schedule. */
export function teacherProfile(w: World, t: Staff) {
  const own = w.lessons.filter((l) => (l.teacher_id === t.id || l.co_teacher_id === t.id) && l.status === 'active');
  const groups = groupLessons(own);
  const subjects = [...new Set(own.map((l) => cleanSubject(l.subject)))];
  const classes = [...new Set(own.flatMap((l) => (l.class ?? '').split(/\s+/).filter(Boolean)))].sort(sortClasses);
  const studentIds = [...new Set(own.flatMap((l) => l.student_ids))];
  const slots = new Set(own.map((l) => `${l.day}-${l.hour}`)).size;
  const days = [...new Set(own.map((l) => l.day))].sort();
  const declared = (t.subjects ?? '').split(/[,،]/).map((x) => x.trim()).filter(Boolean);
  return { own, groups, subjects: declared.length ? declared : subjects, classes, studentIds, slots, days };
}

export const cleanSubject = (s: string) => s.replace(/\s*\(.*\)\s*/g, '').trim();

/** Teachers a student meets in the room, with the subjects. */
export function studentTeachers(w: World, s: Student) {
  const mine = w.lessons.filter((l) => l.student_ids.includes(s.id) && l.status === 'active');
  const map = new Map<string, { id: string; name: string; subjects: Set<string>; slots: number }>();
  for (const l of mine)
    for (const [id, name] of [[l.teacher_id, l.teacher], [l.co_teacher_id, l.co_teacher]] as const) {
      if (!id || !name) continue;
      const e = map.get(id) ?? { id, name, subjects: new Set<string>(), slots: 0 };
      e.subjects.add(cleanSubject(l.subject));
      e.slots++;
      map.set(id, e);
    }
  return [...map.values()].map((x) => ({ ...x, subjects: [...x.subjects] }));
}

/** Data-quality and coverage issues worth an admin's attention. */
export function issues(w: World) {
  const groups = groupLessons(w.lessons);
  const noAnswer = groups.filter((g) => g.status === 'attention');
  const flagged = groups.filter((g) => g.status === 'active' && g.needsCheck);
  const unassigned = w.students.filter((s) => s.status === 'active' && !w.lessons.some((l) => l.student_ids.includes(s.id)));
  // student booked in two different room lessons in the same slot
  const clashes: { student: Student; day: number; hour: number }[] = [];
  for (const s of w.students) {
    const seen = new Map<string, Lesson>();
    for (const l of w.lessons.filter((x) => x.student_ids.includes(s.id) && x.status === 'active')) {
      const k = `${l.day}-${l.hour}`;
      const prev = seen.get(k);
      if (prev && (prev.teacher_id !== l.teacher_id || prev.subject !== l.subject)) clashes.push({ student: s, day: l.day, hour: l.hour });
      seen.set(k, l);
    }
  }
  return { noAnswer, flagged, unassigned, clashes };
}

export type { LessonGroup };
