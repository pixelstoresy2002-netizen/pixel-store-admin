import { queryString } from './api.ts';

export type ProductListFilters = {
  search: string; categoryId: string; brandId: string; condition: '' | 'NEW' | 'USED';
  active: '' | 'true' | 'false'; sort: 'updatedAt' | 'createdAt' | 'priceUsd' | 'name' | 'sku'; order: 'asc' | 'desc';
};

export const initialProductFilters: ProductListFilters = { search: '', categoryId: '', brandId: '', condition: '', active: '', sort: 'updatedAt', order: 'desc' };

export function hasProductFilters(filters: ProductListFilters): boolean {
  return (Object.keys(initialProductFilters) as Array<keyof ProductListFilters>).some((key) => filters[key] !== initialProductFilters[key]);
}

export function productListQuery(filters: ProductListFilters, page: number): string {
  return queryString({ includeReferences: true, page, limit: 20, q: filters.search.trim() || undefined,
    categoryId: filters.categoryId || undefined, brandId: filters.brandId || undefined,
    condition: filters.condition || undefined, active: filters.active === '' ? undefined : filters.active === 'true',
    sort: filters.sort, order: filters.order });
}
