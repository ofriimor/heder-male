import { HOURS, SCHOOL_DAYS, nowInSchool } from './constants';
import type { World } from './data';

export function greetingFor(name: string, d = new Date()) {
  const { time } = nowInSchool(d);
  const h = Number(time.slice(0, 2));
  const part = h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב';
  const first = name.split(' ')[0];
  return first ? `${part}, ${first}` : part;
}

/** One sentence about the room right now. */
export function roomStatus(w: World, staffId: string | null) {
  const n = nowInSchool();
  if (!SCHOOL_DAYS.includes(n.day)) return 'אין לימודים היום';
  const active = w.lessons.filter((l) => l.status === 'active' && l.day === n.day);
  if (n.hour != null) {
    const groups = new Set(active.filter((l) => l.hour === n.hour).map((l) => `${l.teacher_id}-${l.subject}`)).size;
    const mine = staffId && active.some((l) => l.hour === n.hour && (l.teacher_id === staffId || l.co_teacher_id === staffId));
    if (mine) return `עכשיו שעה ${n.hour} — יש לך מפגש בחדר`;
    return groups ? `עכשיו שעה ${n.hour} · ${groups === 1 ? 'קבוצה אחת' : `${groups} קבוצות`} בחדר` : `עכשיו שעה ${n.hour} · החדר פנוי`;
  }
  const next = HOURS.find((h) => n.nextHour != null && h.n >= n.nextHour && active.some((l) => l.hour === h.n));
  return next ? `המפגש הראשון בחדר בשעה ${next.from}` : 'אין עוד מפגשים בחדר היום';
}
