'use client';
import { createClient } from './supabase/client';

export function safeName(name: string) {
  const dot = name.lastIndexOf('.');
  const ext = dot > -1 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext ? '.' + ext : ''}`;
}

/** Uploads straight from the browser to the private bucket (Storage RLS allows editors). */
export async function uploadFile(folder: string, file: File | Blob, name: string) {
  const sb = createClient();
  const path = `${folder}/${safeName(name)}`;
  const { error } = await sb.storage.from('files').upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return path;
}

/** Downscale an image to max 2000px (JPEG) before upload. */
export async function resizeImage(file: File, max = 2000): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (scale === 1 && file.size < 2_000_000) return file;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res) => c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.85));
}
