import { NextResponse, type NextRequest } from 'next/server';
import { getStaffer } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { DAYS } from '@/lib/constants';

const esc = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV (UTF-8 with BOM so Excel shows Hebrew correctly). Managers only. */
export async function GET(req: NextRequest) {
  const me = await getStaffer();
  if (me?.role !== 'manager') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const from = req.nextUrl.searchParams.get('from') ?? '2000-01-01';
  const to = req.nextUrl.searchParams.get('to') ?? '2100-01-01';
  const sb = await createClient();
  const { data } = await sb
    .from('lesson_log')
    .select('date, happened, reason, summary, author_name, lessons(day, hour, class, subject)')
    .gte('date', from)
    .lte('date', to)
    .order('date');

  const header = ['תאריך', 'יום', 'שעה', 'כיתה', 'נושא', 'התקיים', 'סיבה', 'מה נעשה', 'דווח ע"י'];
  const rows = (data ?? []).map((r) => {
    const l = (Array.isArray(r.lessons) ? r.lessons[0] : r.lessons) as { day: number; hour: number; class: string; subject: string } | null;
    return [r.date, l ? DAYS[l.day] : '', l?.hour, l?.class, l?.subject, r.happened ? 'כן' : 'לא', r.reason, r.summary, r.author_name];
  });
  const csv = '﻿' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="lesson-log-${from}-${to}.csv"`,
    },
  });
}
