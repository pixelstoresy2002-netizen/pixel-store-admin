import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

const srcRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
registerHooks({
  resolve(specifier, context, nextResolve) {
    const candidate = specifier.startsWith('@/') ? resolve(srcRoot, specifier.slice(2)) :
      specifier.startsWith('.') && context.parentURL?.startsWith('file:') ? resolve(dirname(fileURLToPath(context.parentURL)), specifier) : null;
    if (candidate && !existsSync(candidate)) {
      for (const suffix of ['.ts', '.tsx']) if (existsSync(candidate + suffix)) return nextResolve(pathToFileURL(candidate + suffix).href, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!url.endsWith('.tsx')) return nextLoad(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    return { format: 'module', source, shortCircuit: true };
  },
});

const { SUPPORTED_MVP_COMMIT } = await import('./backend-version.ts');
const { default: ProductManagement } = await import('../components/admin/ProductManagement.tsx');
const { default: RequestManagement } = await import('../components/admin/RequestManagement.tsx');
const { default: AdminResourceManager } = await import('../components/admin/AdminResourceManager.tsx');
const { default: AdminSettingsView } = await import('../components/admin/AdminSettingsView.tsx');
const { default: DashboardOverview } = await import('../components/admin/DashboardOverview.tsx');
const { default: MediaManagement } = await import('../components/admin/MediaManagement.tsx');
const { default: GalleryEditor } = await import('../components/admin/GalleryEditor.tsx');
const { default: ProductTagPicker } = await import('../components/admin/ProductTagPicker.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });

const product = { id: '550e8400-e29b-41d4-a716-446655440010', sku: 'SKU1', slug: 'pixel-one', name: { ar: 'منتج', en: 'Product' }, description: { ar: 'وصف', en: 'Description' }, category: { id: 'cat', slug: 'cat', name: { ar: 'فئة', en: 'Category' } }, brand: { id: 'brand', slug: 'brand', name: 'Brand' }, condition: 'NEW', isActive: false, stockStatus: 'IN_STOCK', priceUsdCents: 500, variants: { enabled: false, axisName: null, items: [], representative: null }, images: [], updatedAt: '2026-12-14T12:00:00.000Z' };
const references = { categories: [{ id: 'cat', isActive: true, parentId: null, slug: 'cat', nameAr: 'فئة', nameEn: 'Category' }], brands: [{ id: 'brand', isActive: true, slug: 'brand', name: 'Brand' }] };
const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const version = () => response({ source: 'VERCEL_GIT_COMMIT_SHA', commit: SUPPORTED_MVP_COMMIT });
const list = (items = [product], page = 1) => response({ data: { items, references, pagination: { page, limit: 20, total: 60, totalPages: 3 } } });
const wait = (ms = 230) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
function deferred() { let resolvePromise; const promise = new Promise((resolveDeferred) => { resolvePromise = resolveDeferred; }); return { promise, resolve: resolvePromise }; }
function button(root, text) { return root.findAllByType('button').find((node) => node.children.join('') === text); }
async function mount(onSavingChange = () => {}) {
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(ProductManagement, { lang: 'en', onSavingChange })); });
  await act(async () => { await wait(); });
  return renderer;
}
async function edit(renderer) {
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  const input = renderer.root.findAllByType('input').find((node) => node.props.value === 'منتج');
  await act(async () => { input.props.onChange({ target: { value: 'مسودة' } }); });
}

test('saving disables the form, ignores editing attempts and prevents duplicate submits', async (context) => {
  const pending = deferred(); let writes = 0; let sentPayload; const savingStates = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') { writes++; sentPayload = JSON.parse(init.body); return pending.promise; }
    return list();
  });
  const renderer = await mount((value) => savingStates.push(value)); await edit(renderer);
  const form = renderer.root.findByType('form');
  await act(async () => { form.props.onSubmit({ preventDefault() {} }); form.props.onSubmit({ preventDefault() {} }); });
  assert.equal(writes, 1);
  assert.equal(sentPayload.nameAr, 'مسودة');
  assert.deepEqual(savingStates, [true]);
  assert.equal(renderer.root.findByType('fieldset').props.disabled, true);
  const input = renderer.root.findAllByType('input').find((node) => node.props.value === 'مسودة');
  await act(async () => { input.props.onChange({ target: { value: 'تعديل متأخر' } }); });
  assert.equal(renderer.root.findAllByType('input').some((node) => node.props.value === 'مسودة'), true);
  await act(async () => { pending.resolve(response({ data: { item: { ...product, name: { ar: 'مسودة', en: 'Product' } } } })); await wait(10); });
  assert.equal(renderer.root.findAllByType('form').length, 0);
  assert.deepEqual(savingStates, [true, false]);
  await act(async () => { renderer.unmount(); });
});

test('validation, network and conflict failures keep the draft and unlock the editor', async (context) => {
  let failure = 'network'; let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method !== 'PATCH') return list();
    writes++;
    if (failure === 'network') throw new Error('offline');
    return response({ error: { code: 'PRODUCT_CONFLICT', message: 'Conflict' } }, 409);
  });
  const renderer = await mount(); await edit(renderer);
  let input = renderer.root.findAllByType('input').find((node) => node.props.value === 'مسودة');
  await act(async () => { input.props.onChange({ target: { value: '' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.equal(writes, 0);
  input = renderer.root.findAllByType('input').find((node) => node.props.value === '');
  await act(async () => { input.props.onChange({ target: { value: 'مسودة' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.equal(renderer.root.findByType('fieldset').props.disabled, false);
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'مسودة'));
  failure = 'conflict';
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.equal(writes, 2);
  assert.equal(renderer.root.findByType('fieldset').props.disabled, false);
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'مسودة'));
  await act(async () => { renderer.unmount(); });
});

test('save refresh uses current filters, sorting and page and ignores older responses', async (context) => {
  const saving = deferred(); const old = deferred(); const calls = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') return saving.promise;
    const query = new URL(String(url)).searchParams;
    calls.push(Object.fromEntries(query));
    if (query.get('q') === 'pixel' && query.get('sort') === 'updatedAt') return old.promise;
    return list([product], Number(query.get('page')));
  });
  const renderer = await mount(); await edit(renderer);
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  const search = renderer.root.findAllByType('input').find((node) => node.props.placeholder === 'Name or SKU');
  await act(async () => { search.props.onChange({ target: { value: 'pixel' } }); });
  await act(async () => { await wait(); });
  const sort = renderer.root.findAllByType('select').find((node) => node.props.value === 'updatedAt');
  await act(async () => { sort.props.onChange({ target: { value: 'name' } }); });
  await act(async () => { await wait(); });
  const next = renderer.root.findAllByType('button').find((node) => node.props['aria-label'] === 'Next page');
  await act(async () => { next.props.onClick(); });
  await act(async () => { await wait(); });
  await act(async () => { saving.resolve(response({ data: { item: product } })); await wait(10); });
  await act(async () => { await wait(); });
  assert.deepEqual({ q: calls.at(-1).q, sort: calls.at(-1).sort, order: calls.at(-1).order, page: calls.at(-1).page }, { q: 'pixel', sort: 'name', order: 'desc', page: '2' });
  await act(async () => { old.resolve(list([{ ...product, id: 'old', sku: 'STALE' }])); await wait(10); });
  assert.equal(renderer.root.findAll((node) => node.type === 'span' && node.children.includes('STALE')).length, 0);
  assert.ok(renderer.root.findAll((node) => node.type === 'span' && node.children.includes('SKU1')).length);
  assert.equal(renderer.root.findAllByType('input').find((node) => node.props.placeholder === 'Name or SKU').props.value, 'pixel');
  await act(async () => { renderer.unmount(); });
});

test('product fields, contextual actions and form errors expose accessible relationships', async (context) => {
  const variantProduct = { ...product, variants: { enabled: true, axisName: 'Size', representative: null, items: [
    { id: 'variant-a', value: 'Small', priceUsdCents: 100, stockStatus: 'IN_STOCK', imageId: null, imageUrl: null, sortOrder: 0, isActive: true },
    { id: 'variant-b', value: 'Large', priceUsdCents: 200, stockStatus: 'IN_STOCK', imageId: null, imageUrl: null, sortOrder: 1, isActive: true },
  ] } };
  context.mock.method(globalThis, 'fetch', async () => list([variantProduct]));
  const renderer = await mount();
  assert.equal(button(renderer.root, 'Edit').props['aria-label'], 'Edit Product (SKU1)');
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  const skuLabel = renderer.root.findAllByType('label').find((node) => node.children.includes('SKU'));
  const sku = renderer.root.findAllByType('input').find((node) => node.props.value === 'SKU1');
  assert.equal(skuLabel.props.htmlFor, sku.props.id);
  assert.ok(renderer.root.findAllByType('span').some((node) => node.props.id === sku.props['aria-describedby']));
  assert.ok(renderer.root.findAllByProps({ role: 'group' }).some((node) => node.props['aria-label'] === 'Variant 2'));
  assert.ok(renderer.root.findAllByType('button').some((node) => node.props['aria-label'] === 'Move value 2 up'));
  const name = renderer.root.findAllByType('input').find((node) => node.props.value === 'منتج');
  await act(async () => { name.props.onChange({ target: { value: '' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  const form = renderer.root.findByType('form');
  assert.ok(form.props['aria-labelledby']);
  assert.ok(renderer.root.findAllByProps({ role: 'alert' })[0].findAllByType('span').some((node) => node.props.id === form.props['aria-describedby']));
  await act(async () => { renderer.update(React.createElement(ProductManagement, { lang: 'ar', onSavingChange() {} })); });
  assert.equal(renderer.root.findByType('form').props.dir, 'rtl');
  assert.ok(renderer.root.findAllByProps({ role: 'group' }).some((node) => node.props['aria-label'] === 'الخيار 2'));
  assert.ok(renderer.root.findAllByType('button').some((node) => node.props['aria-label'] === 'نقل القيمة 2 للأعلى'));
  assert.equal(renderer.root.findAllByType('input').find((node) => node.props.id === name.props.id).props.value, '');
  await act(async () => { renderer.unmount(); });
});

test('request controls identify their card and associate a save error with the draft', async (context) => {
  const item = { id: 'request-1', customerName: 'Ada', customerPhone: '000', note: null, adminNotes: null,
    productId: product.id, productName: { ar: 'منتج', en: 'Product' }, productSku: 'SKU1', variant: null,
    usdPriceCentsSnapshot: 100, usdRateSnapshot: 100, sypPriceSnapshot: '100', status: 'NEW', createdAt: product.updatedAt, updatedAt: product.updatedAt };
  let compatible = false; let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return compatible ? version() : response({});
    if (init?.method === 'PATCH') { writes++; return response({ error: { code: 'REQUEST_CONFLICT', message: 'Conflict' } }, 409); }
    return response({ data: { items: [item], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(RequestManagement, { lang: 'en', onDirtyChange() {} })); });
  await act(async () => { await wait(); });
  const card = renderer.root.findByType('article');
  const notes = card.findByType('textarea');
  assert.equal(notes.props['aria-label'], 'Internal notes — Product (Ada)');
  assert.equal(card.findByType('select').props['aria-label'], 'Status — Product (Ada)');
  await act(async () => { notes.props.onChange({ target: { value: 'Draft note' } }); });
  await act(async () => { button(card, 'Save changes').props.onClick(); await wait(10); });
  assert.equal(writes, 0);
  assert.equal(card.findByType('textarea').props.value, 'Draft note');
  compatible = true;
  await act(async () => { button(card, 'Save changes').props.onClick(); await wait(10); });
  assert.equal(writes, 1);
  const alert = card.findByProps({ role: 'alert' });
  assert.ok(alert.findAllByType('span').some((node) => node.props.id === card.findByType('textarea').props['aria-describedby']));
  assert.equal(card.findByType('textarea').props.value, 'Draft note');
  assert.equal(card.findByType('textarea').props['aria-invalid'], undefined);
  await act(async () => { renderer.update(React.createElement(RequestManagement, { lang: 'ar', onDirtyChange() {} })); });
  assert.match(card.findByType('textarea').props['aria-label'], /ملاحظات داخلية/);
  assert.equal(card.findByType('textarea').props.value, 'Draft note');
  await act(async () => { renderer.unmount(); });
});

test('attribute draft remains editable and no write occurs when deployment is unverified', async (context) => {
  let writes = 0;
  context.mock.method(globalThis, 'fetch', async (_url, init) => {
    if (init?.method === 'PATCH' || init?.method === 'POST') { writes++; throw new Error('Unexpected mutation'); }
    return list([{ ...product, attributes: [] }]);
  });
  const renderer = await mount();
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  await act(async () => { button(renderer.root, 'Add text-based attribute').props.onClick(); });
  let labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic definition')).findByType('input').props.onChange({ target: { value: 'الذاكرة' } }); });
  labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic value')).findByType('input').props.onChange({ target: { value: '16 GB' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.equal(writes, 0);
  assert.match(renderer.root.findByProps({ role: 'alert' }).children[0].children.join(''), /deployment is verified/);
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'الذاكرة'));
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === '16 GB'));
  await act(async () => { renderer.unmount(); });
});

test('matching configured release allows one versioned attribute PATCH without variants', async (context) => {
  const calls = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') return response({ data: { item: { ...product, attributes: [] } } });
    return list([{ ...product, attributes: [] }]);
  });
  const renderer = await mount();
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  await act(async () => { button(renderer.root, 'Add text-based attribute').props.onClick(); });
  let labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic definition')).findByType('input').props.onChange({ target: { value: 'الذاكرة' } }); });
  labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic value')).findByType('input').props.onChange({ target: { value: '16 GB' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(30); });
  const writes = calls.filter((call) => call.init?.method === 'PATCH');
  assert.equal(writes.length, 1);
  assert.deepEqual(JSON.parse(writes[0].init.body), { id: product.id, expectedUpdatedAt: product.updatedAt, attributeConfiguration: { items: [{ nameAr: 'الذاكرة', valueAr: '16 GB', sortOrder: 0 }], createMissing: false } });
  await act(async () => { renderer.unmount(); });
});

test('taxonomy editor retains a draft on conflict and sends a versioned PATCH', async (context) => {
  const id = '550e8400-e29b-41d4-a716-446655440010';
  const item = { id, slug: 'devices', nameAr: 'أجهزة', nameEn: 'Devices', parentId: null, isActive: true, sortOrder: 0, createdAt: product.updatedAt, updatedAt: product.updatedAt, _count: { products: 0, children: 0 } };
  const requests = []; const editing = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => { requests.push({ url: String(url), init });
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') return response({ error: { code: 'TAXONOMY_CONFLICT', message: 'Conflict' } }, 409);
    return response({ data: { kind: 'categories', items: [item], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } }); });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'categories', onEditingChange: (value) => editing.push(value) })); });
  await act(async () => { await wait(); });
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  const input = renderer.root.findAllByType('input').find((node) => node.props.value === 'Devices');
  await act(async () => { input.props.onChange({ target: { value: 'New draft' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  const patch = requests.find((entry) => entry.init?.method === 'PATCH');
  assert.deepEqual(JSON.parse(patch.init.body), { id, expectedUpdatedAt: product.updatedAt, nameEn: 'New draft' });
  assert.equal(renderer.root.findByProps({ role: 'alert' }).children.some((child) => typeof child === 'string' && child.includes('conflicts')), true);
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'New draft'));
  assert.deepEqual(editing, [true]);
  await act(async () => { renderer.unmount(); });
});

test('settings save preserves unsaved values after a concurrency conflict', async (context) => {
  const item = { id: product.id, createdAt: product.updatedAt, updatedAt: product.updatedAt, storeNameAr: 'متجر', storeNameEn: 'Store', storeDescriptionAr: null, storeDescriptionEn: null, usdToSypRate: 100, phone: null, whatsapp: null, email: null, addressAr: null, addressEn: null, facebook: null, instagram: null };
  const calls = []; const dirty = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => { calls.push({ url: String(url), init });
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') return response({ error: { code: 'SETTINGS_CONFLICT', message: 'Conflict' } }, 409);
    return response({ data: { item } }); });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminSettingsView, { lang: 'en', onDirtyChange: (value) => dirty.push(value) })); });
  await act(async () => { await wait(30); });
  const input = renderer.root.findAllByType('input').find((node) => node.props.value === 'Store');
  await act(async () => { input.props.onChange({ target: { value: 'Draft store' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'Draft store'));
  assert.match(renderer.root.findByProps({ role: 'alert' }).children.join(''), /changed on the server/);
  assert.deepEqual(JSON.parse(calls.find((call) => call.init?.method === 'PATCH').init.body), { id: item.id, expectedUpdatedAt: item.updatedAt, storeNameEn: 'Draft store' });
  assert.deepEqual(dirty, [true]);
  assert.equal(button(renderer.root, 'Save changes').props.disabled, true);
  item.updatedAt = '2026-12-27T00:00:00Z';
  item.storeNameEn = 'Refreshed name';
  await act(async () => { await button(renderer.root, 'Discard draft and reload settings').props.onClick(); });
  assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'Refreshed name'));
  assert.deepEqual(dirty, [true, false]);
  assert.equal(calls.filter((call) => call.init?.method === 'PATCH').length, 1);
  await act(async () => { renderer.unmount(); });
});

test('settings distinguish a missing singleton, retry reads, and preserve multiline drafts after a mismatched receipt', async (context) => {
  const item = { id: product.id, updatedAt: product.updatedAt, createdAt: product.updatedAt, storeNameAr: 'متجر', storeNameEn: 'Store',
    storeDescriptionEn: 'First\nSecond', storeDescriptionAr: null, usdToSypRate: 100, phone: null, whatsapp: null, email: null,
    addressAr: null, addressEn: null, facebook: null, instagram: null };
  let reads = 0; const writes = []; const pending = deferred();
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    assert.equal(new URL(String(url)).pathname, '/api/admin/settings');
    assert.equal(init.credentials, 'include');
    if (init.method === 'PATCH') { writes.push(JSON.parse(init.body)); return pending.promise; }
    return ++reads === 1 ? response({ error: { code: 'SETTINGS_NOT_FOUND' } }, 404) : response({ data: { item } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminSettingsView, { lang: 'en', onDirtyChange() {} })); });
  try {
    await act(async () => { await wait(25); });
    assert.match(renderer.root.findByProps({ role: 'alert' }).children[0], /No store settings record/);
    assert.equal(renderer.root.findAllByType('form').length, 0);
    await act(async () => { button(renderer.root, 'Retry').props.onClick(); });
    const description = renderer.root.findAllByType('textarea').find((node) => node.props.value === 'First\nSecond');
    await act(async () => description.props.onChange({ target: { value: 'First\nUpdated' } }));
    const submit = renderer.root.findByType('form').props.onSubmit;
    await act(async () => { void submit({ preventDefault() {} }); void submit({ preventDefault() {} }); });
    assert.deepEqual(writes, [{ id: item.id, expectedUpdatedAt: item.updatedAt, storeDescriptionEn: 'First\nUpdated' }]);
    await act(async () => { pending.resolve(response({ data: { item: { ...item, id: 'different' } } })); });
    assert.equal(button(renderer.root, 'Save changes').props.disabled, true);
    assert.equal(description.props.value, 'First\nUpdated');
    assert.match(renderer.root.findByProps({ role: 'alert' }).children[0], /could not be confirmed/);
  } finally { await act(async () => renderer.unmount()); }
});

test('request list retries malformed data and an incomplete PATCH receipt keeps the pending note', async (context) => {
  const item = { id: product.id, customerName: 'Customer', customerPhone: '', note: null, adminNotes: null, productId: null,
    productName: { ar: 'منتج', en: 'Archived product' }, productSku: 'OLD', usdPriceCentsSnapshot: 100, usdRateSnapshot: 20,
    sypPriceSnapshot: '20', variant: null, status: 'NEW', createdAt: product.updatedAt, updatedAt: product.updatedAt };
  let reads = 0; const writes = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    assert.equal(new URL(String(url)).pathname, '/api/admin/customer-requests');
    if (init.method === 'PATCH') { writes.push(JSON.parse(init.body)); return response({ data: {} }); }
    return ++reads === 1 ? response({ data: { items: [{}] } }) : list([item]);
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(RequestManagement, { lang: 'en', onDirtyChange() {} })); });
  try {
    await act(async () => { await wait(); });
    assert.equal(renderer.root.findAllByType('article').length, 0);
    await act(async () => button(renderer.root, 'Retry').props.onClick());
    const card = renderer.root.findByType('article');
    await act(async () => card.findByType('textarea').props.onChange({ target: { value: 'Draft note' } }));
    await act(async () => button(card, 'Save changes').props.onClick());
    assert.deepEqual(writes, [{ id: item.id, expectedUpdatedAt: item.updatedAt, adminNotes: 'Draft note' }]);
    assert.equal(reads, 2);
    assert.equal(button(card, 'Save changes').props.disabled, true);
    assert.equal(card.findByType('textarea').props.value, 'Draft note');
    await act(async () => button(card, 'Discard draft and refresh list').props.onClick());
    assert.equal(reads, 3);
    assert.equal(renderer.root.findByType('textarea').props.value, '');
  } finally { await act(async () => renderer.unmount()); }
});

test('analytics retry renders the latest zero snapshot in both languages after overlapping reads', async (context) => {
  const data = { products: { total: 0, active: 0 }, customerRequests: { total: 0, byStatus: { NEW: 0, CONTACTED: 0, IN_PROGRESS: 0, COMPLETED: 0, CANCELLED: 0 } },
    offers: { active: 0 }, services: { active: 0 }, asOf: product.updatedAt };
  const slow = deferred(); let reads = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(String(url)).pathname, '/api/admin/analytics'); assert.equal(init.credentials, 'include');
    if (++reads === 1) return response({ data: {} });
    if (reads === 2) return slow.promise;
    return response({ data });
  });
  let renderer;
  const view = (lang) => React.createElement(DashboardOverview, { lang, onNavigate() {} });
  await act(async () => { renderer = TestRenderer.create(view('en')); });
  try {
    await act(async () => { await wait(25); });
    const retry = button(renderer.root, 'Retry');
    await act(async () => { retry.props.onClick(); retry.props.onClick(); });
    await act(async () => { slow.resolve(response({ data: { ...data, services: { active: 9 } } })); });
    assert.deepEqual(renderer.root.findAllByType('dd').map((node) => node.children.join('')), Array(10).fill('0'));
    assert.equal(renderer.root.findByType('time').props.dateTime, data.asOf);
    await act(async () => renderer.update(view('ar')));
    assert.equal(renderer.root.findByType('section').props.dir, 'rtl');
    assert.ok(renderer.root.findAllByType('dt').some((node) => node.children.includes('ملغى')));
    assert.equal(reads, 3);
  } finally { await act(async () => renderer.unmount()); }
});

test('settings immediately adopt server-normalized values and the new version after saving', async (context) => {
  const item = { id: product.id, createdAt: product.updatedAt, updatedAt: product.updatedAt, storeNameAr: 'متجر', storeNameEn: 'Store',
    storeDescriptionAr: null, storeDescriptionEn: null, usdToSypRate: 100, phone: null, whatsapp: null, email: null, addressAr: null, addressEn: null, facebook: null, instagram: null };
  const newVersion = '2026-12-27T10:00:00Z'; const writes = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init.method === 'PATCH') {
      writes.push(JSON.parse(init.body));
      return response({ data: { item: { ...item, storeNameEn: 'Server name', updatedAt: newVersion } } });
    }
    return response({ data: { item } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminSettingsView, { lang: 'en', onDirtyChange() {} })); });
  try {
    await act(async () => { await wait(25); });
    for (const [oldName, newName] of [['Store', 'Draft name'], ['Server name', 'Another draft']]) {
      const input = renderer.root.findAllByType('input').find((node) => node.props.value === oldName);
      await act(async () => input.props.onChange({ target: { value: newName } }));
      await act(async () => { await renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
    }
    assert.deepEqual(writes, [
      { id: item.id, expectedUpdatedAt: item.updatedAt, storeNameEn: 'Draft name' },
      { id: item.id, expectedUpdatedAt: newVersion, storeNameEn: 'Another draft' },
    ]);
  } finally { await act(async () => renderer.unmount()); }
});

test('request list returns to the last available page when the result set shrinks', async (context) => {
  const pages = [];
  context.mock.method(globalThis, 'fetch', async (url) => {
    const page = Number(new URL(String(url)).searchParams.get('page')); pages.push(page);
    const total = pages.length === 1 ? 21 : 0;
    return response({ data: { items: [], pagination: { page, limit: 20, total, totalPages: Math.ceil(total / 20) } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(RequestManagement, { lang: 'en', onDirtyChange() {} })); });
  try {
    await act(async () => { await wait(); });
    await act(async () => renderer.root.findByProps({ 'aria-label': 'Next page' }).props.onClick());
    await act(async () => { await wait(); });
    await act(async () => { await wait(); });
    assert.deepEqual(pages, [1, 2, 1]);
    assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Previous page' }).length, 0);
    assert.ok(renderer.root.findAllByType('p').some((node) => node.children.includes('No requests match these filters.')));
  } finally { await act(async () => renderer.unmount()); }
});

test('pending media upload disables retry for the same selected file', async (context) => {
  const file = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'sample.png', { type: 'image/png' }); let uploads = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'POST') { uploads++; return response({ error: { code: 'MEDIA_UPLOAD_PENDING', message: 'Pending' } }, 503); }
    return response({ data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(MediaManagement, { lang: 'en', ownerId: 'pending-user', onEditingChange() {} })); });
  await act(async () => { await wait(30); });
  await act(async () => { await renderer.root.findByType('input').props.onChange({ target: { files: [file] } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.equal(uploads, 1);
  assert.equal(button(renderer.root, 'Upload image').props.disabled, true);
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  assert.equal(uploads, 1);
  await act(async () => { renderer.unmount(); });
});

test('unknown create outcome disables duplicate submissions until list reload', async (context) => {
  let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'POST') { writes++; return response({ data: {} }, 201); }
    return response({ data: { kind: 'categories', items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'categories', onEditingChange() {} })); });
  await act(async () => { await wait(); });
  await act(async () => { button(renderer.root, 'Add').props.onClick(); });
  for (const [name, value] of [['Slug', 'devices'], ['Arabic name', 'أجهزة'], ['English name', 'Devices']]) {
    const input = renderer.root.findAllByType('label').find((node) => node.children.includes(name)).findByType('input');
    await act(async () => { input.props.onChange({ target: { value } }); });
  }
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.match(renderer.root.findByProps({ role: 'alert' }).children[0], /could not be confirmed/);
  assert.equal(button(renderer.root, 'Save').props.disabled, true);
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  assert.equal(writes, 1);
  await act(async () => { renderer.unmount(); });
});

test('gallery picker exposes only READY assets and preserves ordered selections', async (context) => {
  const base = { publicId: 'asset', url: null, mimeType: 'image/png', sizeBytes: 10, createdAt: product.updatedAt, updatedAt: product.updatedAt };
  context.mock.method(globalThis, 'fetch', async () => response({ data: { items: [{ ...base, id: 'ready', status: 'READY' }, { ...base, id: 'pending', status: 'PENDING' }], pagination: { page: 1, limit: 20, total: 2, totalPages: 1 } } }));
  let latest;
  function Harness() { const [gallery, setGallery] = React.useState([]); latest = gallery; return React.createElement(GalleryEditor, { lang: 'en', value: gallery, onChange: setGallery }); }
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(Harness)); });
  await act(async () => { button(renderer.root, 'Choose managed media').props.onClick(); await wait(30); });
  await act(async () => { await wait(30); });
  assert.equal(renderer.root.findAllByType('li').length, 1);
  await act(async () => { button(renderer.root, 'Add').props.onClick(); });
  assert.deepEqual(latest.map((entry) => entry.mediaId), ['ready']);
  await act(async () => { renderer.unmount(); });
});

test('product tag picker retains selections across pages and does not add inactive tags', async (context) => {
  const base = { slug: 'tag', nameAr: 'وسم', nameEn: 'Tag', sortOrder: 0, createdAt: product.updatedAt, updatedAt: product.updatedAt, _count: { products: 0, categories: 0 }, categoryIds: [] };
  context.mock.method(globalThis, 'fetch', async (url) => { const page = Number(new URL(String(url)).searchParams.get('page')); return response({ data: { kind: 'use-case-tags', items: page === 1 ? [{ ...base, id: 'tag-1', isActive: true }, { ...base, id: 'tag-inactive', isActive: false }] : [{ ...base, id: 'tag-2', isActive: true }], pagination: { page, limit: 20, total: 3, totalPages: 2 } } }); });
  let latest;
  function Harness() { const [tags, setTags] = React.useState([]); latest = tags; return React.createElement(ProductTagPicker, { lang: 'en', value: tags, onChange: setTags }); }
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(Harness)); });
  await act(async () => { button(renderer.root, 'Choose tags').props.onClick(); await wait(30); });
  await act(async () => { await wait(30); });
  let inputs = renderer.root.findAllByType('input');
  assert.equal(inputs[1].props.disabled, true);
  await act(async () => { inputs[0].props.onChange(); });
  await act(async () => { button(renderer.root, 'Next').props.onClick(); await wait(30); });
  await act(async () => { await wait(30); });
  inputs = renderer.root.findAllByType('input');
  await act(async () => { inputs[0].props.onChange(); });
  assert.deepEqual(latest, ['tag-1', 'tag-2']);
  await act(async () => { renderer.unmount(); });
});

test('product filters include inactive taxonomy while the editor permits only active replacements', async (context) => {
  const inactive = { id: 'archived', isActive: false, slug: 'archived', parentId: null, name: 'Retired', nameAr: 'مؤرشف', nameEn: 'Retired' };
  const refs = { categories: [...references.categories, inactive], brands: [...references.brands, inactive] };
  context.mock.method(globalThis, 'fetch', async () => response({ data: { items: [product], references: refs, pagination: { total: 1, totalPages: 1, page: 1, limit: 20 } } }));
  const renderer = await mount();
  assert.equal(renderer.root.findAllByType('option').filter((option) => option.props.value === 'archived' && !option.props.disabled).length, 2);
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  const form = renderer.root.findByType('form');
  const archived = form.findAllByType('option').filter((option) => option.props.value === 'archived');
  assert.equal(archived.length, 2);
  assert.ok(archived.every((option) => option.props.disabled));
  assert.equal(form.findAllByType('h3').filter((heading) => heading.children.includes('Merchandising')).length, 0);
  await act(async () => renderer.unmount());
});

test('tag editor retains off-page categories, removes explicitly and refreshes after versioned save', async (context) => {
  const base = { createdAt: product.updatedAt, updatedAt: product.updatedAt, isActive: true, sortOrder: 1, nameAr: 'الأجهزة', nameEn: 'Devices', slug: 'devices' };
  const originalId = '550e8400-e29b-41d4-a716-446655440011';
  const addedId = '550e8400-e29b-41d4-a716-446655440012';
  const tag = { ...base, id: product.id, categoryIds: [originalId], _count: { products: 2, categories: 1 } };
  const writes = []; const reads = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') { writes.push(JSON.parse(init.body)); return response({ data: { item: tag } }); }
    const { pathname, searchParams } = new URL(url);
    reads.push(pathname);
    const page = Number(searchParams.get('page'));
    const pagination = { page, total: 1, totalPages: 1, limit: 20 };
    if (pathname.endsWith('/use-case-tags')) return response({ data: { kind: 'use-case-tags', items: [tag], pagination } });
    assert.equal(searchParams.get('active'), 'true');
    const item = { ...base, id: page === 1 ? originalId : addedId, parentId: null, _count: { products: 0, children: 0 } };
    return response({ data: { kind: 'categories', items: [item], pagination: { ...pagination, total: 21, totalPages: 2 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'use-case-tags', onEditingChange() {} })); });
  await act(async () => { await wait(); });
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  await act(async () => { button(renderer.root, 'Choose category').props.onClick(); });
  await act(async () => { await wait(); });
  const panel = () => renderer.root.findByProps({ id: button(renderer.root, 'Close category list').props['aria-controls'] });
  assert.equal(panel().findByProps({ type: 'checkbox' }).props.checked, true);
  await act(async () => { button(panel(), 'Next').props.onClick(); });
  await act(async () => { await wait(); });
  await act(async () => { panel().findByProps({ type: 'checkbox' }).props.onChange(); });
  const remove = renderer.root.findByProps({ 'aria-label': 'Remove ' + originalId });
  await act(async () => { remove.props.onClick(); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(20); });
  assert.deepEqual(writes, [{ id: product.id, expectedUpdatedAt: product.updatedAt, categoryIds: [addedId] }]);
  assert.equal(reads.at(-1), '/api/admin/taxonomy/use-case-tags');
  await act(async () => renderer.unmount());
});

test('category editor excludes self and direct children, and preserves the draft on referenced archive rejection', async (context) => {
  const parent = { id: product.id, parentId: null, nameAr: 'أجهزة', nameEn: 'Devices', slug: 'devices', isActive: true, sortOrder: 0,
    createdAt: product.updatedAt, updatedAt: product.updatedAt, _count: { products: 1, children: 1 } };
  const child = { ...parent, id: '550e8400-e29b-41d4-a716-446655440019', parentId: parent.id, slug: 'phones', nameEn: 'Phones' };
  const other = { ...parent, id: '550e8400-e29b-41d4-a716-446655440018', slug: 'equipment', nameEn: 'Equipment' };
  const writes = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') { writes.push(JSON.parse(init.body)); return response({ requestId: 'ref-123', error: { code: 'TAXONOMY_REFERENCED', message: 'Referenced' } }, 409); }
    return response({ data: { kind: 'categories', items: [parent, child, other], pagination: { page: 1, total: 3, totalPages: 1, limit: 20 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'categories', onEditingChange() {} })); });
  await act(async () => { await wait(); });
  await act(async () => { renderer.root.findByProps({ 'aria-label': 'Edit Devices (' + parent.id + ')' }).props.onClick(); });
  await act(async () => { button(renderer.root, 'Choose category').props.onClick(); });
  await act(async () => { await wait(); });
  const panel = renderer.root.findByProps({ id: button(renderer.root, 'Close category list').props['aria-controls'] });
  assert.equal(panel.findAllByProps({ type: 'radio' }).length, 1);
  assert.ok(panel.findAllByType('bdi').some((node) => node.children.includes('Equipment')));
  const active = renderer.root.findByType('form').findAllByType('label').find((node) => node.children.includes('Active')).findByType('input');
  await act(async () => { active.props.onChange({ target: { checked: false } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.deepEqual(writes, [{ id: parent.id, expectedUpdatedAt: parent.updatedAt, isActive: false }]);
  assert.equal(active.props.checked, false);
  assert.ok(renderer.root.findByProps({ role: 'alert' }).children.some((child) => typeof child === 'string' && child.includes('referenced')));
  await act(async () => renderer.unmount());
});

test('product list returns to the last available page when the result set shrinks', async (context) => {
  const pages = [];
  context.mock.method(globalThis, 'fetch', async (url) => {
    const page = Number(new URL(url).searchParams.get('page'));
    pages.push(page);
    return response({ data: { items: page === 1 ? [product] : [], references, pagination: {
      page, limit: 20, total: pages.length === 1 ? 21 : 1, totalPages: pages.length === 1 ? 2 : 1,
    } } });
  });
  const renderer = await mount();
  await act(async () => { renderer.root.findByProps({ 'aria-label': 'Next page' }).props.onClick(); });
  await act(async () => { await wait(); });
  await act(async () => { await wait(); });
  assert.deepEqual(pages, [1, 2, 1]);
  assert.ok(button(renderer.root, 'Edit'));
  await act(async () => renderer.unmount());
});

test('uncertain upload retains its key across reselection and navigation and does not submit twice', async (context) => {
  const keys = []; let success = false;
  const file = () => new File([new Uint8Array([255,216,255,1])], 'retry.jpg', { type: 'image/jpeg', lastModified: 12 });
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'POST') {
      keys.push(init.headers['Idempotency-Key']);
      if (!success) throw new Error('Disconnected');
      return response({ data: { item: { id: product.id, publicId: 'managed/test', mimeType: 'image/jpeg', url: 'https://example.com/test.jpg', sizeBytes: 4 } } });
    }
    return response({ data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } });
  });
  let renderer;
  async function open() {
    await act(async () => { renderer = TestRenderer.create(React.createElement(MediaManagement, { lang: 'en', ownerId: 'retry-owner', onEditingChange() {} })); });
    await act(async () => { await renderer.root.findByType('input').props.onChange({ target: { files: [file()] } }); });
  }
  async function submit() {
    await act(async () => {
      const form = renderer.root.findByType('form');
      form.props.onSubmit({ preventDefault() {} }); form.props.onSubmit({ preventDefault() {} });
      await wait(20);
    });
  }
  await open(); await submit(); assert.equal(keys.length, 1);
  await act(async () => renderer.unmount());
  success = true;
  await open(); await submit();
  assert.deepEqual(keys, [keys[0], keys[0]]);
  assert.ok(renderer.root.findAllByProps({ role: 'status' }).some((node) => node.children.includes('Image saved')));
  await act(async () => renderer.unmount());
});

test('category and both banner kinds attach only a selected READY image in a versioned PATCH', async (context) => {
  const mediaId = '550e8400-e29b-41d4-a716-446655440011';
  const date = product.updatedAt;
  const base = { id: product.id, createdAt: date, updatedAt: date, sortOrder: 0, isActive: true };
  const pagination = { page: 1, totalPages: 1, limit: 20, total: 1 };
  const writes = []; let kind, item;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') { writes.push(JSON.parse(init.body)); return response({ data: { item } }); }
    if (String(url).includes('/api/admin/media?')) {
      const media = { id: mediaId, publicId: 'image', status: 'READY', url: 'https://example.com/a.jpg', mimeType: 'image/jpeg', sizeBytes: 12, createdAt: date, updatedAt: date };
      return response({ data: { items: [media, { ...media, id: 'pending', status: 'PENDING', url: null }], pagination: { ...pagination, total: 2 } } });
    }
    return response({ data: { kind, items: [item], pagination } });
  });
  for (const target of ['categories', 'HERO', 'PROMO']) {
    kind = target === 'categories' ? target : 'banners';
    item = kind === 'categories' ? { ...base, slug: 'devices', nameEn: 'Devices', nameAr: 'أجهزة', parentId: null, _count: { products: 0, children: 0 } }
      : { ...base, kind: target, titleAr: 'بانر', titleEn: 'Banner', subtitleAr: null, subtitleEn: null, imageUrl: 'https://example.com/b.jpg', imagePublicId: 'banner', destinationUrl: null, destinationLabelAr: null, destinationLabelEn: null };
    let renderer;
    await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: kind, onEditingChange() {} })); });
    await act(async () => { await wait(); });
    await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
    await act(async () => { button(renderer.root, 'Choose managed media').props.onClick(); });
    assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Add (pending)' }).length, 0);
    await act(async () => { renderer.root.findByProps({ 'aria-label': 'Add (' + mediaId + ')' }).props.onClick(); });
    await act(async () => { await renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
    assert.deepEqual(writes.at(-1), { id: product.id, expectedUpdatedAt: date, mediaId });
    await act(async () => renderer.unmount());
  }
  assert.equal(writes.length, 3);
});

test('choosing the first product image sends only ordered association IDs and alt text', async (context) => {
  const image = (id, sortOrder) => ({ id, sortOrder, url: 'https://example.com/' + sortOrder + '.png', alt: { ar: null, en: null } });
  const first = image('550e8400-e29b-41d4-a716-446655440014', 0);
  const second = image('550e8400-e29b-41d4-a716-446655440015', 1);
  const stored = { ...product, images: [first, second] }; const writes = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') { writes.push(JSON.parse(init.body)); return response({ data: { item: stored } }); }
    return list([stored]);
  });
  const renderer = await mount();
  await act(async () => button(renderer.root, 'Edit').props.onClick());
  await act(async () => button(renderer.root, 'Make first image').props.onClick());
  await act(async () => renderer.root.findByProps({ 'aria-label': 'English alt text 1' }).props.onChange({ target: { value: 'Front view' } }));
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(15); });
  assert.deepEqual(writes, [{ id: product.id, expectedUpdatedAt: product.updatedAt, galleryConfiguration: { items: [
    { id: second.id, altAr: null, altEn: 'Front view' }, { id: first.id, altAr: null, altEn: null },
  ] } }]);
  await act(async () => renderer.unmount());
});

test('service gallery hydrates sortOrder before editing alt text and retains image identity', async (context) => {
  const first = { id: '550e8400-e29b-41d4-a716-446655440014', sortOrder: 0, altAr: null, altEn: null, url: 'https://example.com/first.png' };
  const second = { ...first, id: '550e8400-e29b-41d4-a716-446655440015', sortOrder: 1 };
  const item = { id: product.id, slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'صيانة', descriptionEn: 'Repair',
    shortDescriptionAr: null, shortDescriptionEn: null, highlights: [], workflowSteps: [], images: [second, first], sortOrder: 0,
    createdAt: product.updatedAt, updatedAt: product.updatedAt, isActive: false, isFeatured: false };
  const writes = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init?.method === 'PATCH') { writes.push(JSON.parse(init.body)); return response({ data: { item } }); }
    return response({ data: { items: [item], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'ar', initialKind: 'services', onEditingChange() {} })); });
  await act(async () => { await wait(); });
  await act(async () => button(renderer.root, 'تعديل').props.onClick());
  await act(async () => renderer.root.findByProps({ 'aria-label': 'النص البديل بالعربية 1' }).props.onChange({ target: { value: 'صيانة' } }));
  await act(async () => { await renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
  assert.deepEqual(writes, [{ id: item.id, expectedUpdatedAt: item.updatedAt, galleryConfiguration: { items: [
    { id: first.id, altAr: 'صيانة', altEn: null }, { id: second.id, altAr: null, altEn: null },
  ] } }]);
  await act(async () => renderer.unmount());
});

test('offer save keeps a rejected draft and refreshes server state and snapshot time after a single PATCH', async (context) => {
  const item = { id: product.id, productId: product.id, titleAr: 'عرض', titleEn: 'Offer', descriptionAr: null, descriptionEn: null,
    priceUsdCents: 1201, startsAt: '2030-01-01T12:00:00+03:00', endsAt: '2030-01-02T12:00:00+03:00',
    state: 'SCHEDULED', isEnabled: true, isExclusive: false, sortOrder: 0, createdAt: product.updatedAt, updatedAt: product.updatedAt };
  const writes = []; let reads = 0; let failure = true; const saving = deferred();
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    assert.equal(init.credentials, 'include');
    assert.equal(new URL(String(url)).pathname, '/api/admin/offers');
    if (init.method === 'PATCH') {
      writes.push(JSON.parse(init.body));
      if (failure) return response({ error: { code: 'ADMIN_ORIGIN_DENIED' }, requestId: 'test-id' }, 403);
      return saving.promise;
    }
    reads++;
    return response({ data: { items: [reads === 1 ? item : { ...item, state: 'ACTIVE', titleEn: 'Server title' }],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 }, asOf: reads === 1 ? product.updatedAt : item.startsAt } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'offers', onEditingChange() {} })); });
  try {
    await act(async () => { await wait(); });
    assert.equal(renderer.root.findAllByType('time')[0].props.dateTime, product.updatedAt);
    await act(async () => button(renderer.root, 'Edit').props.onClick());
    const input = renderer.root.findAllByType('input').find((node) => node.props.value === 'Offer');
    await act(async () => input.props.onChange({ target: { value: 'Draft title' } }));
    const submit = () => renderer.root.findByType('form').props.onSubmit({ preventDefault() {} });
    await act(async () => { await submit(); });
    assert.match(renderer.root.findByProps({ role: 'alert' }).children[0], /Admin origin/);
    assert.ok(renderer.root.findAllByType('input').some((node) => node.props.value === 'Draft title'));
    failure = false;
    await act(async () => { void submit(); void submit(); });
    assert.equal(renderer.root.findByType('fieldset').props.disabled, true);
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[1], { id: item.id, expectedUpdatedAt: item.updatedAt, titleEn: 'Draft title' });
    await act(async () => { saving.resolve(response({ data: { item } })); });
    assert.equal(reads, 2);
    assert.equal(renderer.root.findByProps({ 'aria-label': 'Edit Server title (' + item.id + ')' }).type, 'button');
    assert.equal(renderer.root.findAllByType('time')[0].props.dateTime, item.startsAt);
    assert.ok(renderer.root.findAllByType('p').some((node) => node.children.includes('Active')));
  } finally { await act(async () => renderer.unmount()); }
});

test('banner limit explains inactive records and preserves the draft and existing media', async (context) => {
  const item = { id: product.id, kind: 'HERO', titleEn: 'Banner', titleAr: 'بانر', subtitleEn: null, subtitleAr: null,
    destinationUrl: null, destinationLabelAr: null, destinationLabelEn: null, isActive: false, sortOrder: 1,
    imageUrl: 'https://example.com/a.jpg', imagePublicId: 'existing', createdAt: product.updatedAt, updatedAt: product.updatedAt };
  const writes = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init.method === 'PATCH') {
      writes.push(JSON.parse(init.body)); return response({ error: { code: 'BANNER_LIMIT' } }, 409);
    }
    return list([item]);
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'ar', initialKind: 'banners', onEditingChange() {} })); });
  try {
    await act(async () => { await wait(); });
    await act(async () => button(renderer.root, 'تعديل').props.onClick());
    const select = renderer.root.findByType('form').findAllByType('select').find((node) => node.props.value === 'HERO');
    await act(async () => select.props.onChange({ target: { value: 'PROMO' } }));
    await act(async () => { await renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
    assert.match(renderer.root.findByProps({ role: 'alert' }).children[0], /غير الفعّالة/);
    assert.equal(select.props.value, 'PROMO');
    assert.deepEqual(writes, [{ id: item.id, expectedUpdatedAt: item.updatedAt, kind: 'PROMO' }]);
  } finally { await act(async () => renderer.unmount()); }
});

test('service filter changes take precedence over a pending post-save refresh', async (context) => {
  const item = { id: product.id, slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'صيانة', descriptionEn: 'Repair',
    shortDescriptionAr: null, shortDescriptionEn: null, highlights: [], workflowSteps: [], images: [], isActive: true,
    isFeatured: false, sortOrder: 0, createdAt: product.updatedAt, updatedAt: product.updatedAt };
  const old = deferred(); const queries = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init.method === 'PATCH') return response({ data: { item: { ...item, isActive: false } } });
    const query = new URL(String(url)).searchParams; queries.push(query.get('active'));
    if (queries.length === 2) return old.promise;
    return list([query.has('active') ? { ...item, nameEn: 'Archived service', isActive: false } : item]);
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'services', onEditingChange() {} })); });
  try {
    await act(async () => { await wait(); });
    await act(async () => button(renderer.root, 'Edit').props.onClick());
    const active = renderer.root.findAllByType('label').find((node) => node.children.includes('Active')).findByType('input');
    await act(async () => active.props.onChange({ target: { checked: false } }));
    await act(async () => { void renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); });
    await act(async () => renderer.root.findByType('select').props.onChange({ target: { value: 'false' } }));
    await act(async () => { await wait(); });
    await act(async () => { old.resolve(list([item])); });
    assert.deepEqual(queries, [null, null, 'false']);
    assert.equal(renderer.root.findByProps({ 'aria-label': 'Edit Archived service (' + item.id + ')' }).props.disabled, false);
  } finally { await act(async () => renderer.unmount()); }
});
