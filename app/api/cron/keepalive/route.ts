import { NextResponse, type NextRequest } from 'next/server';
import { createAdmin } from '@/lib/supabase/server';

/**
 * Daily ping (Vercel Cron). Supabase's free tier pauses a project after a week with no activity —
 * e.g. over school holidays. One tiny query a day keeps the database awake.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const { count, error } = await createAdmin().from('staff').select('id', { count: 'exact', head: true });
  if (error) return NextResponse.json({ ok: false }, { status: 500 });
  return NextResponse.json({ ok: true, staff: count });
}
