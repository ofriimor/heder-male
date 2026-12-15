import Nav from '@/components/Nav';
import { requireStaffer } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaffer();
  return (
    <div className="lg:flex">
      <Nav name={me.name} role={me.role} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">{children}</main>
    </div>
  );
}
