import type { Language } from '../types/api.ts';
import { isApiDateTime } from './api-date-time.ts';
import { apiRequest } from './api.ts';

export type AdminAnalytics = { products: { total: number; active: number }; customerRequests: { total: number; byStatus: Record<'NEW' | 'CONTACTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED', number> }; offers: { active: number }; services: { active: number }; asOf: string };
export class InvalidAnalyticsResponse extends Error {}
function object(value: unknown): value is Record<string, unknown> { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function count(value: unknown): value is number { return Number.isSafeInteger(value) && (value as number) >= 0; }
export function normalizeAnalytics(value: unknown): AdminAnalytics {
  if (!object(value) || !object(value.products) || !count(value.products.total) || !count(value.products.active) || !object(value.customerRequests) || !object(value.customerRequests.byStatus)) throw new InvalidAnalyticsResponse('Invalid analytics response');
  const statuses = value.customerRequests.byStatus;
  if (!count(value.customerRequests.total) || !['NEW', 'CONTACTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].every((key) => count(statuses[key])) ||
      !object(value.offers) || !count(value.offers.active) || !object(value.services) || !count(value.services.active) ||
      !isApiDateTime(value.asOf)) throw new InvalidAnalyticsResponse('Invalid analytics response');
  return value as AdminAnalytics;
}
export async function fetchAnalytics(signal?: AbortSignal): Promise<AdminAnalytics> {
  return normalizeAnalytics((await apiRequest<unknown>('/api/admin/analytics', {}, signal)).data);
}

export type OverviewDestination = 'products' | 'requests';
export function dashboardOverview(lang: Language) {
  return lang === 'ar' ? {
    title: 'نظرة عامة',
    cards: [
      { destination: 'products' as const, title: 'المنتجات', description: 'افتح قائمة المنتجات لإدارتها.', action: 'عرض المنتجات' },
      { destination: 'requests' as const, title: 'طلبات العملاء', description: 'افتح قائمة الطلبات لمتابعتها.', action: 'عرض الطلبات' },
    ],
  } : {
    title: 'Overview',
    cards: [
      { destination: 'products' as const, title: 'Products', description: 'Open the product list to manage products.', action: 'View products' },
      { destination: 'requests' as const, title: 'Customer requests', description: 'Open the request list to follow up.', action: 'View requests' },
    ],
  };
}
