'use server';
import { requireStaffer } from '@/lib/auth';
import { getWorld } from '@/lib/data';
import { answer, type Answer } from '@/lib/assistant';

/** Staff only. Answers are computed from the app's own data; nothing is sent to an outside service. */
export async function askRoom(question: string): Promise<Answer> {
  const me = await requireStaffer();
  const q = String(question ?? '').slice(0, 300);
  return answer(await getWorld(), q, me.staffId);
}
