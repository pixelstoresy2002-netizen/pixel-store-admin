'use client';
export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <div role="alert">
      تعذّر عرض الصفحة / Could not display page.{' '}
      <button className="underline" onClick={reset}>
        إعادة المحاولة / Retry
      </button>
    </div>
  );
}
