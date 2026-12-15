import { NextResponse } from 'next/server';
import { getStaffer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

const TABLES = ['staff', 'students', 'timetable', 'lessons', 'lesson_students', 'lesson_exceptions', 'slot_off', 'lesson_log', 'track', 'tasks', 'platforms', 'materials', 'documents', 'albums', 'media'];

/** Full JSON backup of all tables (file contents stay in Storage). Managers only. */
export async function GET() {
  const me = await getStaffer();
  if (me?.role !== 'manager') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const sb = await createClient();
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) {
    const { data: rows, error } = await sb.from(t).select(t === 'students' ? 'id, name, class, status, schedule_type, schedule_note, personal_goal, note, questionnaire_done, created_at' : '*');
    if (error) return NextResponse.json({ error: `${t}: ${error.message}` }, { status: 500 });
    data[t] = rows ?? [];
  }
  const body = JSON.stringify({ format: 'chadar-mila-v2-backup', created_at: new Date().toISOString(), counts: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])), data }, null, 2);
  return new NextResponse(body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="chadar-mila-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
