import type { Language } from '../types/api.ts';

export type OverviewDestination = 'products' | 'requests';
export function dashboardOverview(lang: Language) {
  return lang === 'ar' ? {
    title: 'نظرة عامة', unavailable: 'إحصاءات لوحة التحكم غير متاحة حالياً؛ لم تُنشر واجهة ملخص إداري موثّقة.',
    cards: [
      { destination: 'products' as const, title: 'المنتجات', description: 'افتح قائمة المنتجات لإدارتها.', action: 'عرض المنتجات' },
      { destination: 'requests' as const, title: 'طلبات العملاء', description: 'افتح قائمة الطلبات لمتابعتها.', action: 'عرض الطلبات' },
    ],
  } : {
    title: 'Overview', unavailable: 'Dashboard statistics are unavailable; a documented Admin summary API has not been published.',
    cards: [
      { destination: 'products' as const, title: 'Products', description: 'Open the product list to manage products.', action: 'View products' },
      { destination: 'requests' as const, title: 'Customer requests', description: 'Open the request list to follow up.', action: 'View requests' },
    ],
  };
}
