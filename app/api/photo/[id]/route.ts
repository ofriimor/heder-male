import { NextResponse, type NextRequest } from 'next/server';
import { createAdmin, createClient } from '@/lib/supabase/server';

/** Staff photos are private: only signed-in staff can load them. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: claims } = await sb.auth.getClaims();
  if (!claims?.claims) return new NextResponse(null, { status: 401 });
  const admin = createAdmin();
  const { data: s } = await admin.from('staff').select('photo_path').eq('id', id).maybeSingle();
  if (!s?.photo_path) return new NextResponse(null, { status: 404 });
  const { data: file } = await admin.storage.from('avatars').download(s.photo_path);
  if (!file) return new NextResponse(null, { status: 404 });
  return new NextResponse(file, {
    headers: { 'content-type': file.type || 'image/webp', 'cache-control': 'private, max-age=604800, immutable' },
  });
}
