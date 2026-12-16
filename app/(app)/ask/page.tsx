import Assistant from '@/components/Assistant';
import { requireStaffer } from '@/lib/auth';
import { getWorld } from '@/lib/data';
import { answer, SUGGESTIONS } from '@/lib/assistant';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'שאלו את החדר' };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireStaffer();
  const { q } = await searchParams;
  const first = q ? { q: q.slice(0, 300), a: answer(await getWorld(), q.slice(0, 300), me.staffId) } : null;
  return (
    <>
      <header className="mb-6">
        <div className="eyebrow mb-1">עוזר לצוות</div>
        <h1>שאלו את החדר</h1>
        <p className="mt-1.5 max-w-xl text-[15px] text-ink-500">
          שאלות על המערכת, המורים, הכיתות והתלמידים. התשובות מחושבות מהנתונים של החדר עצמו, ושום מידע לא יוצא מהאתר.
        </p>
      </header>
      <Assistant first={first} suggestions={SUGGESTIONS} />
    </>
  );
}
