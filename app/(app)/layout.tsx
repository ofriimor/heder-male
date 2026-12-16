import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import Nav from '@/components/Nav';
import Credit from '@/components/Credit';
import { getWorld, photoOf } from '@/lib/data';
import Splash from '@/components/Splash';
import { requireStaffer } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaffer();
  const path = (await headers()).get('x-pathname') ?? '';
  if (me.mustChangePassword && !path.startsWith('/account')) redirect('/account?first=1');


  const w = await getWorld();
  const photo = photoOf(w.staff.find((s) => s.id === me.staffId)) ?? me.photo;
  return (
    <div className="lg:flex">
      <Splash />
      <Nav name={me.name} role={me.role} photo={photo} />
      <div className="relative min-w-0 flex-1">
        <div aria-hidden className="top-band pointer-events-none absolute inset-x-0 top-0 h-[210px] lg:h-[250px]" />
        <main className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-10 lg:pt-9">
          {children}
          <Credit className="mt-16" />
        </main>
      </div>
    </div>
  );
}
