import { requireStaffer } from '@/lib/auth';
import { getWorld, photoOf } from '@/lib/data';
import PhotoUpload from '@/components/PhotoUpload';
import { ROLE_LABEL } from '@/lib/constants';
import { loginLabel } from '@/lib/display';
import PasswordForm from '@/components/PasswordForm';
import Passkeys from '@/components/Passkeys';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'החשבון שלי' };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ first?: string }> }) {
  const { first } = await searchParams;
  const me = await requireStaffer();
  const w = await getWorld();
  const linked = w.staff.find((s) => s.id === me.staffId);
  return (
    <div className="max-w-xl">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div>
          <div className="eyebrow mb-1">החשבון שלי</div>
          <h1>{me.name}</h1>
        </div>
        <div className="sm:mr-auto">
          {linked ? (
            <PhotoUpload staffId={linked.id} name={linked.name} src={photoOf(linked)} size={64} />
          ) : (
            <PhotoUpload name={me.name} src={me.photo} size={64} />
          )}
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-4 text-[15px]">
        <div className="panel px-4 py-3"><dt className="eyebrow">כניסה עם</dt><dd className="mt-1" dir="ltr">{loginLabel(me.email)}</dd></div>
        <div className="panel px-4 py-3"><dt className="eyebrow">הרשאה</dt><dd className="mt-1">{ROLE_LABEL[me.role]}</dd></div>
        <div className="panel col-span-2 px-4 py-3">
          <dt className="eyebrow">מקושר/ת למורה</dt>
          <dd className="mt-1">{linked ? linked.name : 'לא מקושר/ת. האדמין יכול/ה לקשר בעמוד הניהול.'}</dd>
        </div>
      </dl>


      <section className="mt-12">
        <h2 className="section-title mb-2">כניסה מהירה</h2>
        <p className="mb-4 text-[15px] text-ink-500">כניסה עם Face ID או טביעת אצבע, בלי סיסמה. הזיהוי נשאר בטלפון.</p>
        <Passkeys />
      </section>

      <section className="mt-12">
        <h2 className="section-title mb-2">{me.mustChangePassword || first ? 'בחירת סיסמה אישית' : 'שינוי סיסמה'}</h2>
        {(me.mustChangePassword || first) && (
          <p className="mb-5 rounded-lg bg-sun-100 px-4 py-3 text-[15px]">נכנסת עם סיסמה זמנית. כדי להמשיך, בחר/י סיסמה אישית.</p>
        )}
        <PasswordForm />
      </section>
    </div>
  );
}
