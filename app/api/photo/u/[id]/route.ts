import { NextResponse, type NextRequest } from 'next/server';
import { createAdmin, createClient } from '@/lib/supabase/server';

/** Photo of a user who isn't linked to a teacher. Signed-in staff only. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: claims } = await (await createClient()).auth.getClaims();
  if (!claims?.claims) return new NextResponse(null, { status: 401 });
  const admin = createAdmin();
  const { data: p } = await admin.from('profiles').select('photo_path').eq('id', id).maybeSingle();
  if (!p?.photo_path) return new NextResponse(null, { status: 404 });
  const { data: file } = await admin.storage.from('avatars').download(p.photo_path);
  if (!file) return new NextResponse(null, { status: 404 });
  return new NextResponse(file, { headers: { 'content-type': file.type || 'image/webp', 'cache-control': 'private, max-age=604800, immutable' } });
}
