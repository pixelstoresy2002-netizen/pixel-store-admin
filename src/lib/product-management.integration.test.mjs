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

const { default: ProductManagement } = await import('../components/admin/ProductManagement.tsx');
const { default: RequestManagement } = await import('../components/admin/RequestManagement.tsx');
const { default: AdminResourceManager } = await import('../components/admin/AdminResourceManager.tsx');
const { default: AdminSettingsView } = await import('../components/admin/AdminSettingsView.tsx');
const { default: MediaManagement } = await import('../components/admin/MediaManagement.tsx');
const { default: GalleryEditor } = await import('../components/admin/GalleryEditor.tsx');
const { default: ProductTagPicker } = await import('../components/admin/ProductTagPicker.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });

const product = { id: '550e8400-e29b-41d4-a716-446655440010', sku: 'SKU1', slug: 'pixel-one', name: { ar: 'منتج', en: 'Product' }, description: { ar: 'وصف', en: 'Description' }, category: { id: 'cat', slug: 'cat', name: { ar: 'فئة', en: 'Category' } }, brand: { id: 'brand', slug: 'brand', name: 'Brand' }, condition: 'NEW', isActive: false, stockStatus: 'IN_STOCK', priceUsdCents: 500, variants: { enabled: false, axisName: null, items: [], representative: null }, images: [], updatedAt: '2026-12-14T12:00:00.000Z' };
const references = { categories: [{ id: 'cat', parentId: null, slug: 'cat', nameAr: 'فئة', nameEn: 'Category' }], brands: [{ id: 'brand', slug: 'brand', name: 'Brand' }] };
const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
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
  context.mock.method(globalThis, 'fetch', async (_url, init) => {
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
  context.mock.method(globalThis, 'fetch', async (_url, init) => {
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
  context.mock.method(globalThis, 'fetch', async (_url, init) => init?.method === 'PATCH'
    ? response({ error: { code: 'REQUEST_CONFLICT', message: 'Conflict' } }, 409)
    : response({ data: { items: [item], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } }));
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(RequestManagement, { lang: 'en', onDirtyChange() {} })); });
  await act(async () => { await wait(); });
  const card = renderer.root.findByType('article');
  const notes = card.findByType('textarea');
  assert.equal(notes.props['aria-label'], 'Internal notes — Product (Ada)');
  assert.equal(card.findByType('select').props['aria-label'], 'Status — Product (Ada)');
  await act(async () => { notes.props.onChange({ target: { value: 'Draft note' } }); });
  await act(async () => { button(card, 'Save changes').props.onClick(); await wait(10); });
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
    if (String(url).endsWith('/api/version')) return response({ source: 'VERCEL_GIT_COMMIT_SHA', commit: 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005' });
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
    if (String(url).endsWith('/api/version')) return response({ source: 'VERCEL_GIT_COMMIT_SHA', commit: 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005' });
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
    if (String(url).endsWith('/api/version')) return response({ source: 'VERCEL_GIT_COMMIT_SHA', commit: 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005' });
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
  await act(async () => { renderer.unmount(); });
});

test('pending media upload disables retry for the same selected file', async (context) => {
  const file = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'sample.png', { type: 'image/png' }); let uploads = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return response({ source: 'VERCEL_GIT_COMMIT_SHA', commit: 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005' });
    if (init?.method === 'POST') { uploads++; return response({ error: { code: 'MEDIA_UPLOAD_PENDING', message: 'Pending' } }, 503); }
    return response({ data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(MediaManagement, { lang: 'en', onEditingChange() {} })); });
  await act(async () => { await wait(30); });
  await act(async () => { renderer.root.findByType('input').props.onChange({ target: { files: [file] } }); });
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
    if (String(url).endsWith('/api/version')) return response({ source: 'VERCEL_GIT_COMMIT_SHA', commit: 'edc2b33f3c6a5fc1aba0eabfcf91429aacb9a005' });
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
