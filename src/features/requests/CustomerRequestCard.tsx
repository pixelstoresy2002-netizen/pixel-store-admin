import Link from 'next/link';
import RequestHistoryDetails from '@/components/admin/RequestHistoryDetails';
import type { AdminCustomerRequest, Language } from '@/types/api';
import { RequestIdentity } from './RequestIdentity';

export default function CustomerRequestCard({ item, lang, href }: {
  item: AdminCustomerRequest; lang: Language; href: string;
}) {
  const ar = lang === 'ar';
  const titleId = 'request-title-' + item.id;
  return <article aria-labelledby={titleId} className="management-card request-card">
    <RequestIdentity item={item} lang={lang} titleId={titleId} />
    <dl className="request-contact">
      <div><dt>{ar ? 'اسم العميل' : 'Customer name'}</dt><dd><bdi>{item.customerName}</bdi></dd></div>
      <div><dt>{ar ? 'رقم الهاتف' : 'Phone number'}</dt><dd><bdi dir="ltr">{item.customerPhone}</bdi></dd></div>
      {item.note && <div><dt>{ar ? 'ملاحظة العميل' : 'Customer note'}</dt><dd className="whitespace-pre-wrap"><bdi>{item.note}</bdi></dd></div>}
    </dl>
    <footer className="request-card-footer">
      <RequestHistoryDetails lang={lang} item={item} />
      <Link prefetch={false} href={href} className="admin-action admin-action-secondary">
        {ar ? 'إدارة الطلب' : 'Manage request'}
      </Link>
    </footer>
  </article>;
}
