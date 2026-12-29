import assert from 'node:assert/strict';
import test from 'node:test';
import { ProductEditorError, ProductSaveError, emptyProductDraft } from './product-editor.ts';
import { localizedProductError, stockLabel } from './product-localization.ts';

test('localizes validation and variant messages without changing draft data', () => {
  const draft = { ...emptyProductDraft(), nameAr: 'منتج', nameEn: 'Product' };
  const error = new ProductSaveError(new ProductEditorError('Arabic name is required (maximum 200 characters).'), undefined, draft, false);
  assert.match(localizedProductError(error, 'ar'), /الاسم بالعربية مطلوب/);
  assert.match(localizedProductError(error, 'en'), /Arabic name is required/);
  assert.equal(draft.nameAr, 'منتج'); assert.equal(draft.nameEn, 'Product');
  assert.match(localizedProductError(new ProductEditorError('Duplicate variant value: 64 GB. Archived values must also be unique.'), 'ar'), /64 GB/);
  assert.equal(stockLabel('ON_REQUEST', 'ar'), 'متاح عند الطلب');
  assert.equal(stockLabel('ON_REQUEST', 'en'), 'On request');
  const blocked = new ProductEditorError('Attribute editing is unavailable until the configured API deployment is verified to preserve existing extraSpecs.');
  assert.match(localizedProductError(blocked, 'ar'), /تعذّر حفظ المواصفات بأمان/);
  assert.match(localizedProductError(blocked, 'en'), /could not be saved safely/);
});

test('localizes API errors while retaining request IDs and partial-save warnings', () => {
  const reason = Object.assign(new Error('conflict'), { code: 'PRODUCT_CONFLICT', requestId: 'request-123' });
  const error = new ProductSaveError(reason, undefined, emptyProductDraft(), true);
  assert.match(localizedProductError(error, 'ar'), /تم إنشاء المنتج/);
  assert.match(localizedProductError(error, 'ar'), /تغيّر المنتج/);
  assert.match(localizedProductError(error, 'ar'), /request-123/);
  assert.match(localizedProductError(error, 'en'), /remaining changes were not saved/);
  const unknown = Object.assign(new Error('Details from server'), { code: 'UNKNOWN_CODE', requestId: 'request-456' });
  assert.match(localizedProductError(unknown, 'ar'), /UNKNOWN_CODE.*Details from server.*request-456/);
});
