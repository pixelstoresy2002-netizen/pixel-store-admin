import { apiBaseUrl } from './api.ts';

function property(value: unknown, ...keys: string[]): unknown {
  for (const key of keys) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}
function contains(value: unknown, names: string[]): boolean { return Array.isArray(value) && names.every((name) => value.includes(name)); }

/** Fail closed if the configured API does not publish the exact safe create shape. */
export function supportsAtomicVariantCreate(spec: unknown): boolean {
  const schemas = property(spec, 'components', 'schemas');
  const create = property(schemas, 'AdminProductCreateInput');
  const initial = property(schemas, 'AdminProductInitialVariantConfiguration');
  const variants = property(initial, 'properties', 'variants');
  const item = property(variants, 'items');
  const description = property(spec, 'paths', '/api/admin/products', 'post', 'description');
  return property(spec, 'paths', '/api/admin/products', 'post', 'requestBody', 'content', 'application/json', 'schema', '$ref') === '#/components/schemas/AdminProductCreateInput' &&
    typeof description === 'string' && /atomically/i.test(description) && /inactive product/i.test(description) &&
    property(create, 'properties', 'variantConfiguration', '$ref') === '#/components/schemas/AdminProductInitialVariantConfiguration' &&
    property(initial, 'additionalProperties') === false && contains(property(initial, 'required'), ['enabled', 'axisName', 'variants']) &&
    property(initial, 'properties', 'enabled', 'const') === true && property(initial, 'properties', 'axisName', 'type') === 'string' &&
    property(variants, 'type') === 'array' && property(variants, 'minItems') === 1 && property(variants, 'maxItems') === 100 &&
    property(item, 'additionalProperties') === false && contains(property(item, 'required'), ['value', 'priceUsdCents', 'stockStatus', 'sortOrder', 'isActive']) &&
    property(item, 'properties', 'id') === undefined && property(item, 'properties', 'imageId') === undefined &&
    property(item, 'properties', 'value', 'type') === 'string' && property(item, 'properties', 'priceUsdCents', 'type') === 'integer' &&
    contains(property(item, 'properties', 'stockStatus', 'enum'), ['IN_STOCK', 'OUT_OF_STOCK', 'ON_REQUEST']) &&
    property(item, 'properties', 'sortOrder', 'type') === 'integer' && property(item, 'properties', 'isActive', 'type') === 'boolean';
}

export async function verifyAtomicVariantCreate(): Promise<boolean> {
  try {
    // The public specification can use wildcard CORS, which forbids credentialed reads.
    const response = await fetch(`${apiBaseUrl}/openapi.json`, { credentials: 'omit', cache: 'no-store', redirect: 'error' });
    return response.ok && supportsAtomicVariantCreate(await response.json());
  } catch { return false; }
}
