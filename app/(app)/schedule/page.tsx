import ScheduleExplorer, { type Lens } from '@/components/ScheduleExplorer';
import AutoRefresh from '@/components/AutoRefresh';
import { getWorld, getExceptions } from '@/lib/data';
import { requireStaffer } from '@/lib/auth';
import { nowInSchool, todayISO } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'מערכת שעות' };

type SP = { lens?: string; v?: string; d?: string; h?: string; check?: string; day?: string };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await requireStaffer();
  const today = todayISO();
  const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const [world, exceptions] = await Promise.all([getWorld(), getExceptions(today, in30)]);
  const lens = (['room', 'hour', 'class', 'teacher', 'student'].includes(sp.lens ?? '') ? sp.lens : 'room') as Lens;
  const now = nowInSchool();
  return (
    <>
    <AutoRefresh seconds={120} />
    <ScheduleExplorer
      world={world}
      exceptions={exceptions}
      isAdmin={me.role === 'manager'}
      myStaffId={me.staffId}
      now={{ day: now.day, hour: now.hour, nextHour: now.nextHour }}
      init={{ lens, v: sp.v, d: Number(sp.d) || undefined, h: Number(sp.h) || undefined, check: !!sp.check, day: Number(sp.day) || undefined }}
    />
    </>
  );
}
