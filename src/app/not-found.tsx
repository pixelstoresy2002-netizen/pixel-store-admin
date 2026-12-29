import Link from 'next/link';
export default function NotFound() {
  return (
    <main>
      <h1>الصفحة غير موجودة / Page not found</h1>
      <Link href="/">لوحة الإدارة / Dashboard</Link>
    </main>
  );
}
