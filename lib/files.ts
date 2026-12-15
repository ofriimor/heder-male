export const fileUrl = (path: string, download?: string) =>
  `/api/file?p=${encodeURIComponent(path)}${download ? `&dl=${encodeURIComponent(download)}` : ''}`;

const MB = 1024 * 1024;
export const fmtSize = (n: number | null | undefined) =>
  n == null ? '' : n >= MB ? `${(n / MB).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;

/** Short, text-only file type label. */
export function fileKind(mime: string | null, kind: string, path?: string | null) {
  const p = (path ?? '').toLowerCase();
  if (kind === 'link') return 'קישור';
  if (mime?.includes('pdf') || p.endsWith('.pdf')) return 'PDF';
  if (mime?.includes('word') || /\.docx?$/.test(p)) return 'WORD';
  if (mime?.includes('presentation') || /\.pptx?$/.test(p)) return 'מצגת';
  if (mime?.includes('sheet') || /\.(xlsx?|csv)$/.test(p)) return 'EXCEL';
  if (mime?.startsWith('image/')) return 'תמונה';
  if (mime?.startsWith('video/')) return 'וידאו';
  return 'קובץ';
}
