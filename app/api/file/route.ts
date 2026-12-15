import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getStaffer } from '@/lib/auth';

/** Redirects to a short-lived signed URL for a private file. Staff only (RLS also enforces it). */
export async function GET(req: NextRequest) {
  if (!(await getStaffer())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const path = req.nextUrl.searchParams.get('p');
  if (!path || path.includes('..')) return NextResponse.json({ error: 'bad path' }, { status: 400 });
  const download = req.nextUrl.searchParams.get('dl');
  const sb = await createClient();
  const { data, error } = await sb.storage
    .from('files')
    .createSignedUrl(path, 120, download ? { download: download || true } : undefined);
  if (error || !data) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
