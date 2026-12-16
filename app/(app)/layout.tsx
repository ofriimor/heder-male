import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Nav from '@/components/Nav';
import Splash from '@/components/Splash';
import { greetingFor, roomStatus } from '@/lib/greeting';
import { requireStaffer } from '@/lib/auth';
import { getWorld } from '@/lib/data';
import { teacherProfile } from '@/lib/insights';
import { sortClasses } from '@/lib/constants';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaffer();
  const path = (await headers()).get('x-pathname') ?? '';
  if (me.mustChangePassword && !path.startsWith('/account')) redirect('/account?first=1');

  const w = await getWorld();
  const index = {
    teachers: w.staff.map((t) => ({ id: t.id, name: t.name, info: teacherProfile(w, t).subjects.join(', ') })),
    students: w.students.map((s) => ({ id: s.id, name: s.name, class: s.class })),
    classes: [...new Set([...w.timetable.map((t) => t.class), ...w.students.map((s) => s.class)])].sort(sortClasses),
  };

  return (
    <div className="lg:flex">
      <Splash greeting={greetingFor(me.name)} status={roomStatus(w, me.staffId)} />
      <Nav name={me.name} role={me.role} index={index} />
      <div className="relative min-w-0 flex-1">
        <div aria-hidden className="top-band pointer-events-none absolute inset-x-0 top-0 h-[210px] lg:h-[250px]" />
        <main className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-9">{children}</main>
      </div>
    </div>
  );
}
