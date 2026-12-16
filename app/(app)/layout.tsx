import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Nav from '@/components/Nav';
import Splash from '@/components/Splash';
import School from '@/components/School';
import { greetingFor, roomStatus } from '@/lib/greeting';
import { requireStaffer } from '@/lib/auth';
import { getWorld } from '@/lib/data';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaffer();
  const path = (await headers()).get('x-pathname') ?? '';
  if (me.mustChangePassword && !path.startsWith('/account')) redirect('/account?first=1');

  const w = await getWorld();

  return (
    <div className="lg:flex">
      <Splash greeting={greetingFor(me.name)} status={roomStatus(w, me.staffId)} />
      <Nav name={me.name} role={me.role} />
      <div className="relative min-w-0 flex-1">
        <div aria-hidden className="top-band pointer-events-none absolute inset-x-0 top-0 h-[210px] lg:h-[250px]" />
        <main className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-9">
          {children}
          {/* Phones: the school sits quietly at the end of every page (desktop has it in the side rail) */}
          <footer data-noprint className="mt-14 flex justify-center border-t border-mist-200 pt-6 lg:hidden">
            <School />
          </footer>
        </main>
      </div>
    </div>
  );
}
