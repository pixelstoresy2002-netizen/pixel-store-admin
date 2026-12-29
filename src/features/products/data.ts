import { apiRequest, ApiError } from '@/lib/api';
import { findRecord } from '@/lib/admin-routing';
import type { AdminProduct, Pagination, ProductReferences } from '@/types/api';
export type ProductResponse = {
  items: AdminProduct[];
  pagination: Pagination;
  references?: ProductReferences;
};
export async function productEditorData(id: string | undefined, signal: AbortSignal) {
  let references: ProductReferences | undefined;
  async function read(page: number, signal: AbortSignal) {
    const params = new URLSearchParams({
      page: String(page),
      limit: id ? '50' : '1',
      sort: 'sku',
      order: 'asc',
    });
    if (page === 1) params.set('includeReferences', 'true');
    const { data } = await apiRequest<ProductResponse>('/api/admin/products?' + params, {}, signal);
    if (page === 1) {
      if (!Array.isArray(data?.references?.brands) || !Array.isArray(data.references.categories))
        throw new ApiError('Missing product references', 200);
      references = data.references;
    }
    return data;
  }
  if (!id) {
    await read(1, signal);
    return { product: undefined, references: references! };
  }
  const found = await findRecord<AdminProduct, ProductResponse>(id, read, signal);
  return found ? { product: found.item, references: references! } : null;
}
