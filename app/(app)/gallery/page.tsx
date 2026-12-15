import PageHeader from '@/components/PageHeader';
import Gallery from '@/components/Gallery';
import { createClient } from '@/lib/supabase/server';
import { canEdit, requireStaffer } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function GalleryPage() {
  const me = await requireStaffer();
  const sb = await createClient();
  const [{ data: albums }, { data: media }] = await Promise.all([
    sb.from('albums').select('id, name').order('sort'),
    sb.from('media').select('id, album_id, type, file_path, caption, taken_on, created_at').order('taken_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }),
  ]);
  const paths = (media ?? []).map((m) => m.file_path);
  const { data: signed } = paths.length ? await sb.storage.from('files').createSignedUrls(paths, 60 * 60) : { data: [] };
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const items = (media ?? []).map((m) => ({ ...m, url: urlOf.get(m.file_path) ?? '' }));

  return (
    <>
      <PageHeader title="גלריה" subtitle={`${items.length} פריטים`} />
      <Gallery albums={albums ?? []} items={items} canUpload={canEdit(me.role)} isManager={me.role === 'manager'} />
    </>
  );
}
