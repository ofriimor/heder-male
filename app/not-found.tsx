import Link from 'next/link';
import { Mark } from '@/components/Logo';

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <Mark size={72} className="mx-auto" />
        <h1 className="mt-8">העמוד לא נמצא</h1>
        <Link href="/" className="btn-primary mt-6">חזרה לדף הבית</Link>
      </div>
    </main>
  );
}
