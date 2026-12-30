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
    if (specifier === '@/lib/auth-client') return {url:'data:text/javascript,export const authClient = {signIn:{email:args=>globalThis.routeAuth.email(args)},getSession:()=>globalThis.routeAuth.getSession(),signOut:()=>globalThis.routeAuth.signOut()}',shortCircuit:true};
    if (['next/link','next/navigation'].includes(specifier)) return nextResolve(new URL('./test-support/next-router.mjs', import.meta.url).href, context);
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
const { Navigation } = await import('./test-support/next-router.mjs');
const { DashboardContext } = await import('../providers/dashboard.tsx');
const { default: ProductList } = await import('../features/products/ProductList.tsx');
const { default: ProductEditor } = await import('../features/products/ProductEditor.tsx');
const { default: RequestList } = await import('../features/requests/RequestList.tsx');
const { default: RequestEditor } = await import('../features/requests/RequestEditor.tsx');
const { default: ResourceList } = await import('../features/resources/ResourceList.tsx');
const { default: ResourceEditor } = await import('../features/resources/ResourceEditor.tsx');
const { default: Settings } = await import('../features/settings/Settings.tsx');
const { default: Overview } = await import('../features/overview/DashboardOverview.tsx');
const { default: MediaUpload } = await import('../features/media/MediaUpload.tsx');
const { default: MediaList } = await import('../features/media/MediaList.tsx');
const noop = () => {};
// The harness supplies only navigation and the already-authenticated shell context.
// Actual route screens perform all reads, validation, draft updates and saves.
function routed(start, screen) {
  return function TestRoutes(props) {
    const [href, setHref] = React.useState(() => typeof start === 'string' ? start : start(props));
    const url = new URL(href, 'http://localhost:3001');
    const router = React.useMemo(() => ({ push: setHref, replace: setHref }), []);
    const params = React.useMemo(() => new URLSearchParams(url.search), [url.search]);
    window.location = url;
    window.history = { replaceState: (_state, _title, value) => {
      window.location = new URL(value, url); setHref(window.location.pathname + window.location.search);
    } };
    const ctx = { lang:props.lang, ownerId:props.ownerId ?? 'fixture', setDirty: props.onDirtyChange ?? props.onEditingChange ?? noop, setBusy: props.onSavingChange ?? noop };
    return React.createElement(Navigation.Provider, {value:{router,params,path:url.pathname}},
      React.createElement(DashboardContext.Provider, {value:ctx}, screen(url.pathname.split('/'),props)));
  };
}
const element = React.createElement;
const ProductManagement = routed('/products', parts => parts.length===2 ? element(ProductList) : element(ProductEditor,{id:parts[2]==='new'?undefined:parts[2]}));
const RequestManagement = routed('/requests', parts => parts.length===2 ? element(RequestList) : element(RequestEditor,{id:parts[2]}));
const AdminResourceManager = routed(({initialKind:k})=>['categories','brands','use-case-tags'].includes(k)?'/taxonomy/'+k:'/'+k,
  (parts,{initialKind:kind})=> parts.at(-1)===kind ? element(ResourceList,{kind}) : element(ResourceEditor,{kind,id:parts.at(-1)==='new'?undefined:parts.at(-2)}));
const AdminSettingsView = routed('/settings/edit', parts => element(Settings,{key:parts.join('/'),edit:parts[2]==='edit'}));
const DashboardOverview = routed('/', () => element(Overview));
const { UploadReceipt } = await import('../features/media/UploadReceipt.tsx');
const MediaManagement = routed(props=>props.start ?? '/media/upload', parts => element(UploadReceipt,null,parts[2]==='upload'?element(MediaUpload):element(MediaList)));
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
function button(root, text) { return root.findAll(node => node.type === 'button' || node.type === 'a').find((node) => node.children.join('') === text || (text === 'Edit' && node.type === 'a' && node.props.title?.startsWith('Edit '))); }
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

test('dashboard scrolls the document and exposes a keyboard-dismissible mobile navigation', async () => {
  const css = readFileSync(resolve(srcRoot,'app/globals.css'),'utf8');
  assert.match(css,/\.admin-header\s*\{[^}]*position: fixed/);
  assert.match(css,/\.admin-sidebar\s*\{[^}]*position: sticky[^}]*top: var\(--admin-header-height[^}]*block-size: calc\(100dvh - var\(--admin-header-height/);
  assert.match(css,/\.admin-navigation\s*\{[^}]*max-block-size: 100%[^}]*overflow-y: auto/);
  assert.match(css,/@media \(width < 64rem\)[\s\S]*?\.admin-sidebar \{ block-size: auto/);
  assert.match(css,/scroll-padding-block-start: calc\(var\(--admin-header-height/);
  const {default:Shell}=await import('../components/DashboardShell.tsx');
  const previousDoc=globalThis.document;
  globalThis.document=Object.assign(new EventTarget(),{documentElement:{}});
  globalThis.routeAuth={getSession:async()=>({data:{user:{id:product.id}}})};
  let renderer;
  try {
    const value={router:{replace(){}},path:'/products',params:new URLSearchParams()};
    await act(async()=>{renderer=TestRenderer.create(element(Navigation.Provider,{value},element(Shell,null,'Content')));});
    const menu=renderer.root.findByProps({'aria-controls':'admin-navigation'});
    assert.equal(menu.props['aria-expanded'],false);
    await act(async()=>menu.props.onClick());
    assert.equal(menu.props['aria-expanded'],true);
    await act(async()=>renderer.root.findByType('aside').props.onKeyDown({key:'Escape'}));
    assert.equal(menu.props['aria-expanded'],false);
    assert.doesNotMatch(renderer.root.findByType('main').props.className,/overflow-y-|h-screen/);
  } finally { if(renderer) await act(async()=>renderer.unmount()); globalThis.document=previousDoc; delete globalThis.routeAuth; }
});

test('product row and both native links use the same filtered editor URL and ignore independent controls', async context => {
  const reads = [];
  context.mock.method(globalThis,'fetch',async url=>{
    const params=new URL(url).searchParams;
    reads.push(Object.fromEntries(params));
    return list([product],Number(params.get('page')));
  });
  const start='/products?page=2&sort=name';
  const Screen=routed(start,parts=>parts.length===2?element(ProductList):element('p',null,'Editor'));
  let view;
  const oldSelection=window.getSelection;
  window.getSelection=()=>null;
  try {
    await act(async()=>{ view=TestRenderer.create(element(Screen,{lang:'en'})); });
    await act(async()=>{ await wait(); });
    const row=view.root.findAllByType('tr').find(node=>node.props.onClick);
    const links=row.findAllByType('a');
    const href='/products/'+product.id+'/edit?from='+encodeURIComponent(start);
    assert.deepEqual(links.map(link=>link.props.href),[href,href]);
    assert.equal(links[0].findByType('bdi').children[0],'Product');
    assert.equal(links[1].props.title,'Edit Product');
    assert.equal(links[1].props['aria-label'],'Edit Product');
    assert.equal(links[1].findByType('svg').props['aria-hidden'],'true');
    for (const control of ['input','select','button','a']) {
      await act(async()=>row.props.onClick({target:{closest:selector=>selector.split(',').includes(control)}}));
      assert.equal(window.location.pathname,'/products');
    }
    await act(async()=>row.props.onClick({target:{closest:()=>null}}));
    assert.equal(window.location.pathname+window.location.search,href);
    assert.equal(reads[0].limit,'7');
    assert.equal(reads[0].page,'2');
  } finally { if(view) await act(async()=>view.unmount()); window.getSelection=oldSelection; }
});

test('27 products occupy four server pages and the final six rows retain their return URL', async context => {
  const inventory = Array.from({ length: 27 }, (_, index) => ({ ...product, id: 'product-' + (index + 1) }));
  context.mock.method(globalThis, 'fetch', async url => {
    const query = new URL(url).searchParams;
    const page = Number(query.get('page'));
    const limit = Number(query.get('limit'));
    assert.equal(limit, 7);
    return response({ data: { items: inventory.slice((page - 1) * limit, page * limit), references,
      pagination: { page, limit, total: inventory.length, totalPages: Math.ceil(inventory.length / limit) } } });
  });
  const renderer = await mount();
  try {
    for (let page = 1; page <= 4; page++) {
      const rows = renderer.root.findAllByType('tbody')[0].findAllByType('tr');
      assert.equal(rows.length, page === 4 ? 6 : 7);
      const range = renderer.root.findAllByType('bdi').some(node => node.children.join('') === ((page - 1) * 7 + 1) + '–' + Math.min(27, page * 7));
      assert.ok(range);
      const next = renderer.root.findByProps({ 'aria-label': 'Next page' });
      assert.equal(next.props.disabled, page === 4);
      if (page === 4) {
        assert.equal(new URL(rows[0].findAllByType('a')[0].props.href, window.location).searchParams.get('from'), '/products?page=4');
      } else {
        await act(async () => next.props.onClick());
        await act(async () => { await wait(); });
      }
    }
  } finally { await act(async () => renderer.unmount()); }
});

test('new product variants expose active state while generated identifiers and edit-only fields stay hidden', async context => {
  context.mock.method(globalThis, 'fetch', async url => String(url).endsWith('/api/version') ? version() : list());
  const Screen = routed('/products/new', () => element(ProductEditor));
  let renderer;
  try {
    await act(async () => { renderer = TestRenderer.create(element(Screen, { lang: 'en' })); });
    const labels = () => renderer.root.findAllByType('label');
    const check = name => labels().find(label => label.children.includes(name)).findByType('input');
    await act(async () => check('Enabled').props.onChange({ target: { checked: true } }));
    await act(async () => button(renderer.root, 'Add option').props.onClick());
    assert.equal(check('Active variant').props.checked, true);
    await act(async () => check('Active variant').props.onChange({ target: { checked: false } }));
    assert.equal(check('Active variant').props.checked, false);
    assert.ok(labels().every(label => !/SKU|Slug|Sort order|Image override|Visible on storefront/.test(label.children.join(' '))));
  } finally { if (renderer) await act(async () => renderer.unmount()); }
});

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

test('a mismatched product save receipt retains the editor and prevents a second mutation', async context => {
  let writes = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    if (init.method !== 'PATCH') return list();
    writes++;
    return response({data:{item:{...product, id:'550e8400-e29b-41d4-a716-446655440011'}}});
  });
  const renderer = await mount();
  try {
    await edit(renderer);
    const submit = () => renderer.root.findByType('form').props.onSubmit({preventDefault(){}});
    await act(submit);
    assert.equal(button(renderer.root,'Save changes').props.disabled,true);
    assert.ok(renderer.root.findAllByType('input').some(node=>node.props.value==='مسودة'));
    assert.ok(renderer.root.findByProps({role:'alert'}).findAll(node=>node.children.some(child=>typeof child==='string' && child.includes('confirm the save'))).length);
    await act(submit);
    assert.equal(writes,1);
  } finally { await act(async()=>renderer.unmount()); }
});

test('a dirty editor can cancel history traversal and a busy editor blocks it until unmounted', async () => {
  const {useDraftNavigation} = await import('../hooks/use-draft-navigation.ts');
  const previous = {document:globalThis.document,navigation:window.navigation,confirm:window.confirm};
  globalThis.document = new EventTarget();
  window.navigation = new EventTarget();
  let approve = false;
  window.confirm = () => approve;
  function Draft({busy}) {useDraftNavigation(true,busy,false);return null;}
  function navigate() {
    const event = Object.assign(new Event('navigate',{cancelable:true}),{navigationType:'traverse'});
    return window.navigation.dispatchEvent(event);
  }
  let renderer;
  try {
    await act(async()=>{renderer=TestRenderer.create(element(Draft,{busy:false}));});
    assert.equal(navigate(),false);
    approve=true;
    assert.equal(navigate(),true);
    await act(async()=>renderer.update(element(Draft,{busy:true})));
    assert.equal(navigate(),false);
    await act(async()=>renderer.unmount());
    assert.equal(navigate(),true);
  } finally {
    if(renderer) await act(async()=>renderer.unmount());
    globalThis.document = previous.document;
    if(previous.navigation) window.navigation=previous.navigation; else delete window.navigation;
    window.confirm = previous.confirm;
  }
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
  const renderer = await mount();
  const search = renderer.root.findAllByType('input').find((node) => node.props.placeholder === 'Product name');
  await act(async () => { search.props.onChange({ target: { value: 'pixel' } }); });
  await act(async () => { await wait(); });
  const sort = renderer.root.findAllByType('select').find((node) => node.props.value === 'updatedAt');
  await act(async () => { sort.props.onChange({ target: { value: 'name' } }); });
  await act(async () => { await wait(); });
  const next = renderer.root.findAllByType('button').find((node) => node.props['aria-label'] === 'Next page');
  await act(async () => { next.props.onClick(); });
  await act(async () => { await wait(); });
  await edit(renderer);
  assert.equal(renderer.root.findAllByProps({placeholder:'Product name'}).length,0);
  await act(async () => { renderer.root.findByType('form').props.onSubmit({preventDefault(){}}); });
  await act(async () => { saving.resolve(response({ data: { item: product } })); await wait(10); });
  await act(async () => { await wait(); });
  assert.deepEqual({ q: calls.at(-1).q, sort: calls.at(-1).sort, order: calls.at(-1).order, page: calls.at(-1).page }, { q: 'pixel', sort: 'name', order: 'desc', page: '2' });
  await act(async () => { old.resolve(list([{ ...product, id: 'old', name: { en: 'Stale product', ar: 'قديم' } }])); await wait(10); });
  assert.equal(renderer.root.findAll((node) => node.type === 'bdi' && node.children.includes('Stale product')).length, 0);
  assert.ok(renderer.root.findAll((node) => node.type === 'bdi' && node.children.includes('Product')).length);
  assert.equal(renderer.root.findAllByType('input').find((node) => node.props.placeholder === 'Product name').props.value, 'pixel');
  await act(async () => { renderer.unmount(); });
});

test('product fields, contextual actions and form errors expose accessible relationships', async (context) => {
  const variantProduct = { ...product, variants: { enabled: true, axisName: 'Size', representative: null, items: [
    { id: 'variant-a', value: 'Small', priceUsdCents: 100, stockStatus: 'IN_STOCK', imageId: null, imageUrl: null, sortOrder: 0, isActive: true },
    { id: 'variant-b', value: 'Large', priceUsdCents: 200, stockStatus: 'IN_STOCK', imageId: null, imageUrl: null, sortOrder: 1, isActive: true },
  ] } };
  context.mock.method(globalThis, 'fetch', async () => list([variantProduct]));
  const renderer = await mount();
  assert.equal(button(renderer.root, 'Edit').props['aria-label'], 'Edit Product');
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  const labels = renderer.root.findAllByType('label');
  assert.ok(!labels.some(node => /SKU|Slug/i.test(node.children.join(' '))));
  assert.equal(labels.find(node => node.children.includes('Arabic name *')).props.htmlFor,
    renderer.root.findAllByType('input').find(node => node.props.value === 'منتج').props.id);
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
  const item = { id: product.id, customerName: 'Ada', customerPhone: '000', note: null, adminNotes: null,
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
  await act(async () => button(renderer.root, 'Edit request').props.onClick());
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
  await act(async () => { button(renderer.root, 'Add specification').props.onClick(); });
  await act(async () => { button(renderer.root, 'Enter a new specification').props.onClick(); });
  let labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic specification name')).findByType('input').props.onChange({ target: { value: 'الذاكرة' } }); });
  labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic value')).findByType('input').props.onChange({ target: { value: '16 GB' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(10); });
  assert.equal(writes, 0);
  assert.match(renderer.root.findByProps({ role: 'alert' }).children[0].children.join(''), /could not be saved safely/);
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
  await act(async () => { button(renderer.root, 'Add specification').props.onClick(); });
  await act(async () => { button(renderer.root, 'Enter a new specification').props.onClick(); });
  let labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic specification name')).findByType('input').props.onChange({ target: { value: 'الذاكرة' } }); });
  labels = renderer.root.findAllByType('label');
  await act(async () => { labels.find((node) => node.children.includes('Arabic value')).findByType('input').props.onChange({ target: { value: '16 GB' } }); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(30); });
  const writes = calls.filter((call) => call.init?.method === 'PATCH');
  assert.equal(writes.length, 1);
  assert.deepEqual(JSON.parse(writes[0].init.body), { id: product.id, expectedUpdatedAt: product.updatedAt, attributeConfiguration: { items: [{ nameAr: 'الذاكرة', valueAr: '16 GB', sortOrder: 0 }], createMissing: true } });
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
    await act(async () => button(renderer.root, 'Edit request').props.onClick());
    const card = renderer.root.findByType('article');
    await act(async () => card.findByType('textarea').props.onChange({ target: { value: 'Draft note' } }));
    await act(async () => button(card, 'Save changes').props.onClick());
    assert.deepEqual(writes, [{ id: item.id, expectedUpdatedAt: item.updatedAt, adminNotes: 'Draft note' }]);
    assert.equal(reads, 3);
    assert.equal(button(card, 'Save changes').props.disabled, true);
    assert.equal(card.findByType('textarea').props.value, 'Draft note');
    await act(async () => button(card, 'Discard draft and refresh list').props.onClick());
    await act(async () => {await wait();});
    assert.equal(reads, 4);
    await act(async () => button(renderer.root, 'Edit request').props.onClick());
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
    assert.equal(renderer.root.findAllByType('time').length, 0);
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
    return response({ data: { item: writes.length ? {...item,storeNameEn:'Server name',updatedAt:newVersion} : item } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminSettingsView, { lang: 'en', onDirtyChange() {} })); });
  try {
    await act(async () => { await wait(25); });
    for (const [oldName, newName] of [['Store', 'Draft name'], ['Server name', 'Another draft']]) {
      if(oldName === 'Server name'){await act(async()=>{await wait();});await act(async()=>button(renderer.root,'Edit settings').props.onClick());await act(async()=>{await wait();});}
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

test('settings validation blocks writes and a nullable edit persists across a fresh settings read', async (context) => {
  let stored = { id: product.id, createdAt: product.updatedAt, updatedAt: product.updatedAt, storeNameAr: 'متجر', storeNameEn: 'Store',
    storeDescriptionAr: null, storeDescriptionEn: null, usdToSypRate: 100, phone: '555-0100', whatsapp: null, email: null,
    addressAr: null, addressEn: null, facebook: null, instagram: null };
  const writes = [];
  let reads = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    assert.equal(new URL(url).pathname, '/api/admin/settings');
    assert.equal(init.credentials, 'include');
    if (init.method === 'PATCH') {
      const patch = JSON.parse(init.body);
      writes.push(patch);
      stored = { ...stored, phone: patch.phone, usdToSypRate: patch.usdToSypRate, updatedAt: '2026-12-28T00:00:00Z' };
    } else {
      assert.equal(init.method ?? 'GET', 'GET');
      reads++;
    }
    return response({ data: { item: stored } });
  });
  let renderer;
  async function open() {
    await act(async () => { renderer = TestRenderer.create(React.createElement(AdminSettingsView, { lang: 'en', onDirtyChange() {} })); });
    await act(async () => { await wait(); });
  }
  const input = (label) => renderer.root.findAllByType('label').find((node) => node.children.includes(label)).findByType('input');
  const change = (label, value) => act(async () => input(label).props.onChange({ target: { value } }));
  const save = () => act(async () => renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }));
  await open();
  try {
    await change('Phone', '');
    await change('USD to SYP rate', '0');
    await save();
    assert.equal(writes.length, 0);
    const alert = renderer.root.findByProps({ role: 'alert' });
    assert.match(alert.children[0], /USD to SYP rate/);
    assert.equal(input('USD to SYP rate').props['aria-describedby'], alert.props.id);
    assert.equal(input('Phone').props.value, '');
    await change('USD to SYP rate', '125');
    await save();
    assert.deepEqual(writes, [{ id: product.id, expectedUpdatedAt: product.updatedAt, phone: null, usdToSypRate: 125 }]);
    // The post-save list mounts its own read. Let that effect settle before reopening the editor.
    await act(async () => { await wait(10); });
    assert.equal(window.location.pathname, '/settings');
    assert.equal(reads, 2);
    await act(async () => renderer.unmount());
    await open();
    assert.equal(reads, 3);
    assert.equal(input('Phone').props.value, '');
    assert.equal(input('USD to SYP rate').props.value, '125');
    assert.equal(input('Store name (English)').props.value, 'Store');
    assert.equal(button(renderer.root, 'Save changes').props.disabled, true);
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
  for (const [name, value] of [['Arabic name', 'أجهزة'], ['English name', 'Devices']]) {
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
test('suitable uses filter direct category relationships, retain selections and reset search and paging on category change', async context => {
  const row = (id, nameEn, categoryIds, isActive = true) => ({ id, slug: id, nameEn, nameAr: 'استخدام ' + id,
    categoryIds, isActive, sortOrder: 0, createdAt: product.updatedAt, updatedAt: product.updatedAt, _count: { products: 0, categories: categoryIds.length } });
  const uses = [
    row('gaming', 'Gaming', ['accessories', 'parent']), row('legacy', 'Office', ['parent']),
    row('inactive', 'Archived', ['accessories'], false), row('none', 'Unassigned', []),
    ...Array.from({length: 6}, (_, i) => row('use-' + i, 'Direct ' + i, ['accessories'])),
  ];
  const pages = [];
  context.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url).searchParams, page = Number(params.get('page'));
    assert.equal(params.get('limit'), '5');
    pages.push(page);
    return response({ data: { kind: 'use-case-tags', items: uses.slice((page-1)*5, page*5), pagination: { page, limit: 5, total: 10, totalPages: 2 } } });
  });
  let selected, view;
  function Harness({categoryId, lang, creating}) {
    const [value,onChange] = React.useState(creating ? [] : ['legacy', 'gaming']);
    selected = value;
    return element(ProductTagPicker, { categoryId, lang, value, onChange, creating });
  }
  const checks = () => view.root.findAllByProps({type:'checkbox'});
  const settle = async () => act(async () => { await wait(35); });
  try {
    await act(async () => { view = TestRenderer.create(element(Harness, {categoryId:'accessories', lang:'en'})); });
    await settle();
    await act(async () => button(view.root, 'Show suitable uses').props.onClick());
    await settle();
    assert.equal(checks().length, 5);
    assert.ok(checks()[0].props.checked);
    assert.match(JSON.stringify(view.toJSON()), /Unavailable for this category/);
    assert.doesNotMatch(JSON.stringify(view.toJSON()), /Archived|Unassigned/);
    await act(async () => view.root.findByProps({'aria-label':'Next page'}).props.onClick());
    await settle();
    await act(async () => checks()[0].props.onChange());
    await settle();
    assert.deepEqual(selected, ['legacy','gaming','use-4']);
    const search = view.root.findByProps({type:'search'});
    let prevented = false;
    search.props.onKeyDown({key:'Enter', preventDefault(){prevented=true;}});
    assert.ok(prevented);
    await act(async () => search.props.onChange({target:{value:'استخدام use-5'}}));
    await act(async () => { await wait(); });
    assert.equal(checks().length,1);
    assert.deepEqual(pages,[1,2]);
    await act(async () => view.update(element(Harness, {categoryId:'child-of-parent', lang:'ar'})));
    await settle();
    assert.equal(view.root.findByProps({type:'search'}).props.value,'');
    assert.equal(checks().length,0);
    assert.match(JSON.stringify(view.toJSON()), /لا توجد استخدامات مناسبة لهذه الفئة/);
    assert.deepEqual(selected,['legacy','gaming','use-4']);
    await act(async () => view.root.findByProps({'aria-label':'إزالة استخدام legacy'}).props.onClick());
    assert.deepEqual(selected,['gaming','use-4']);
    await act(async () => view.update(element(Harness, {categoryId:'accessories', lang:'en'})));
    await settle();
    assert.equal(checks().length,5);
    assert.ok(checks()[0].props.checked);
    await act(async () => view.unmount());
    await act(async () => { view = TestRenderer.create(element(Harness, {categoryId:'',lang:'ar',creating:true})); });
    assert.match(JSON.stringify(view.toJSON()),/اختاري فئة المنتج أولاً/);
    await act(async () => view.update(element(Harness, {categoryId:'accessories', lang:'en', creating:true})));
    await act(async () => button(view.root,'Show suitable uses').props.onClick());
    await settle();
    assert.equal(checks().length,5);
    assert.ok(checks().every(node => node.props.disabled));
  } finally { if (view) await act(async () => view.unmount()); }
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
  const retainedId = '550e8400-e29b-41d4-a716-446655440013';
  let tag = { ...base, id: product.id, categoryIds: [originalId, retainedId], _count: { products: 2, categories: 2 } };
  const writes = []; const reads = [];
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    const { pathname, searchParams } = new URL(url);
    if (init?.method === 'PATCH') {
      assert.equal(pathname, '/api/admin/taxonomy/use-case-tags');
      const patch = JSON.parse(init.body);
      writes.push(patch);
      tag = { ...tag, categoryIds: patch.categoryIds, updatedAt: '2026-12-28T00:00:00Z',
        _count: { ...tag._count, categories: patch.categoryIds.length } };
      return response({ data: { item: tag } });
    }
    if (pathname === '/api/admin/products') return response({data:{items:[],pagination:{page:1,totalPages:0}}});
    reads.push(pathname);
    const page = Number(searchParams.get('page'));
    const pagination = { page, total: 1, totalPages: 1, limit: 20 };
    if (pathname.endsWith('/use-case-tags')) return response({ data: { kind: 'use-case-tags', items: [tag], pagination } });
    assert.equal(pathname, '/api/admin/taxonomy/categories');
    const rows = [[originalId, 'Devices'], [addedId, 'Books'], [retainedId, 'Laptops']].map(([id, nameEn]) =>
      ({ ...base, id, nameEn, parentId: null, _count: { products: 0, children: 0 } }));
    if (!searchParams.has('active')) return response({data:{kind:'categories',items:rows,pagination:{...pagination,total:3}}});
    assert.equal(searchParams.get('active'), 'true');
    return response({ data: { kind: 'categories', items: [rows[page-1]], pagination: { ...pagination, total: 21, totalPages: 2 } } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'use-case-tags', onEditingChange() {} })); });
  await act(async () => { await wait(); });
  await act(async () => { button(renderer.root, 'Edit').props.onClick(); });
  await act(async () => { button(renderer.root, 'Choose category').props.onClick(); });
  await act(async () => { await wait(); });
  const panel = () => renderer.root.findByProps({ id: button(renderer.root, 'Close category list').props['aria-controls'] });
  assert.equal(panel().findByProps({ type: 'checkbox' }).props.checked, true);
  await act(async () => { panel().findByProps({ 'aria-label': 'Next page' }).props.onClick(); });
  await act(async () => { await wait(); });
  await act(async () => { panel().findByProps({ type: 'checkbox' }).props.onChange(); });
  const remove = renderer.root.findByProps({ 'aria-label': 'Remove Devices' });
  await act(async () => { remove.props.onClick(); });
  await act(async () => { renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }); await wait(20); });
  assert.deepEqual(writes, [{ id: product.id, expectedUpdatedAt: product.updatedAt, categoryIds: [retainedId, addedId] }]);
  await act(async () => {await wait();});
  assert.deepEqual(reads.slice(-2), ['/api/admin/taxonomy/use-case-tags', '/api/admin/taxonomy/categories']);
  assert.match(JSON.stringify(renderer.toJSON()), /Associated categories.*Laptops, Books/);
  assert.equal(reads.filter((path) => path.endsWith('/use-case-tags')).length, 3);
  await act(async () => button(renderer.root, 'Edit').props.onClick());
  for (const name of ['Laptops', 'Books']) assert.ok(renderer.root.findByProps({ 'aria-label': 'Remove ' + name }));
  assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Remove Devices' }).length, 0);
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
  await act(async () => { renderer.root.findAllByType('a').find(n=>n.props['aria-label'] === 'Edit Devices').props.onClick(); });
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
    const items = success && keys.length===2 ? [{id:product.id,publicId:'managed/test',status:'READY',url:'https://example.com/test.jpg',mimeType:'image/jpeg',sizeBytes:4,createdAt:product.updatedAt,updatedAt:product.updatedAt}] : [];
    return response({ data: { items, pagination: { page: Number(new URL(url).searchParams.get('page')), limit: 20, total: 32, totalPages: 2 } } });
  });
  let renderer;
  async function open() {
    await act(async () => { renderer = TestRenderer.create(React.createElement(MediaManagement, { start:'/media/upload?from=%2Fmedia%3Fpage%3D2',lang: 'en', ownerId: 'retry-owner', onEditingChange() {} })); });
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
  assert.equal(window.location.pathname,'/media');
  assert.equal(window.location.search,'?page=2');
  await act(async()=>{await wait();});
  const receipt = renderer.root.findAllByProps({ role: 'status' }).find(node=>node.findAllByType('strong').some(label=>label.children.includes('Image saved')));
  assert.equal(receipt.findByType('img').props.src, 'https://example.com/test.jpg');
  assert.ok(receipt.findAllByType('p').some(node=>node.children.includes('image/jpeg')));
  assert.ok(!receipt.findAllByType('p').some(node=>node.children.includes(product.id)));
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
    assert.deepEqual(renderer.root.findAllByType('button').map(node => node.props['aria-label']).filter(label => label?.startsWith('Add ')), ['Add JPEG image 1']);
    await act(async () => { renderer.root.findByProps({ 'aria-label': 'Add JPEG image 1' }).props.onClick(); });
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
  function mainImage() {
    const cards = renderer.root.findAllByProps({ className: 'gallery-card' });
    assert.deepEqual(cards.map(card => card.findAllByProps({ className: 'gallery-main' }).length), [1, 0]);
    return cards[0].findByType('img').props.src;
  }
  assert.equal(mainImage(), first.url);
  await act(async () => renderer.root.findByProps({'aria-label':'Move up 2'}).props.onClick());
  assert.equal(mainImage(), second.url);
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

test('service gallery attaches READY media, reopens with the owned image ID and detaches by omission', async (context) => {
  const original = { id: '550e8400-e29b-41d4-a716-446655440014', sortOrder: 0, altAr: null, altEn: 'Original cover', url: 'https://example.com/cover.png' };
  const media = { id: '550e8400-e29b-41d4-a716-446655440015', publicId: 'managed/fixture', status: 'READY',
    url: 'https://example.com/ready.png', mimeType: 'image/png', sizeBytes: 12, createdAt: product.updatedAt, updatedAt: product.updatedAt };
  const ownedId = '550e8400-e29b-41d4-a716-446655440016';
  const versions = ['2026-12-28T01:00:00Z', '2026-12-28T02:00:00Z'];
  let stored = { id: product.id, slug: 'repair', nameAr: 'صيانة', nameEn: 'Repair', descriptionAr: 'صيانة', descriptionEn: 'Repair',
    shortDescriptionAr: null, shortDescriptionEn: null, highlights: [], workflowSteps: [], images: [original], sortOrder: 0,
    createdAt: product.updatedAt, updatedAt: product.updatedAt, isActive: false, isFeatured: false };
  const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
  const writes = [];
  let serviceReads = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    const path = new URL(url).pathname;
    if (path === '/api/version') return version();
    assert.equal(init.credentials, 'include');
    if (path === '/api/admin/media') {
      assert.equal(init.method ?? 'GET', 'GET');
      return response({ data: { items: [media], pagination } });
    }
    assert.equal(path, '/api/admin/services');
    if (init.method === 'PATCH') {
      const patch = JSON.parse(init.body);
      writes.push(patch);
      assert.equal(patch.expectedUpdatedAt, stored.updatedAt);
      const images = patch.galleryConfiguration.items.map((entry, sortOrder) => {
        const source = entry.mediaId === media.id ? { id: ownedId, url: media.url } : stored.images.find((image) => image.id === entry.id);
        assert.ok(source);
        return { ...source, sortOrder, altAr: entry.altAr, altEn: entry.altEn };
      });
      stored = { ...stored, images, updatedAt: versions[writes.length - 1] };
      return response({ data: { item: stored } });
    }
    assert.equal(init.method ?? 'GET', 'GET');
    serviceReads++;
    return response({ data: { items: [stored], pagination } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'services', onEditingChange() {} })); });
  try {
    await act(async () => { await wait(); });
    const edit = async () => { await act(async () => {await wait();}); await act(async () => button(renderer.root, 'Edit').props.onClick()); };
    const click = (label) => act(async () => renderer.root.findByProps({ 'aria-label': label }).props.onClick());
    const save = () => act(async () => renderer.root.findByType('form').props.onSubmit({ preventDefault() {} }));
    await edit();
    await act(async () => button(renderer.root, 'Choose managed media').props.onClick());
    await click('Add PNG image 1');
    await click('Move up 2');
    await save();
    assert.deepEqual(writes[0], { id: product.id, expectedUpdatedAt: product.updatedAt, galleryConfiguration: { items: [
      { mediaId: media.id, altAr: null, altEn: null }, { id: original.id, altAr: null, altEn: 'Original cover' },
    ] } });
    await edit();
    assert.equal(renderer.root.findByProps({ 'aria-label': 'English alt text 2' }).props.value, 'Original cover');
    await click('Remove image 2');
    await save();
    assert.deepEqual(writes[1], { id: product.id, expectedUpdatedAt: versions[0], galleryConfiguration: { items: [
      { id: ownedId, altAr: null, altEn: null },
    ] } });
    assert.equal(writes.length, 2);
    await edit();
    assert.equal(serviceReads, 6);
    assert.equal(renderer.root.findAllByProps({ 'aria-label': 'Remove image 2' }).length, 0);
    assert.ok(renderer.root.findByType('form').findAllByType('img').some(node => node.props.src === media.url));
    assert.ok(!renderer.root.findByType('form').findAllByType('p').some(node => node.children.includes(ownedId)));
  } finally { await act(async () => renderer.unmount()); }
});

test('offer save keeps a rejected draft and refreshes server state and operational schedule after a single PATCH', async (context) => {
  const item = { id: product.id, productId: product.id, titleAr: 'عرض', titleEn: 'Offer', descriptionAr: null, descriptionEn: null,
    priceUsdCents: 1201, startsAt: '2030-01-01T12:00:00+03:00', endsAt: '2030-01-02T12:00:00+03:00',
    state: 'SCHEDULED', isEnabled: true, isExclusive: false, sortOrder: 0, createdAt: product.updatedAt, updatedAt: product.updatedAt };
  const writes = []; let reads = 0; let failure = true; const saving = deferred();
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/api/version')) return version();
    assert.equal(init.credentials, 'include');
    if (new URL(url).pathname === '/api/admin/products') return response({ data: {items: [product], pagination: {page:1,totalPages:1}} });
    assert.equal(new URL(String(url)).pathname, '/api/admin/offers');
    if (init.method === 'PATCH') {
      writes.push(JSON.parse(init.body));
      if (failure) return response({ error: { code: 'ADMIN_ORIGIN_DENIED' }, requestId: 'test-id' }, 403);
      return saving.promise;
    }
    reads++;
    return response({ data: { items: [reads <= 2 ? item : { ...item, state: 'ACTIVE', titleEn: 'Server title' }],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 }, asOf: reads === 1 ? product.updatedAt : item.startsAt } });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(AdminResourceManager, { lang: 'en', initialKind: 'offers', onEditingChange() {} })); });
  try {
    await act(async () => { await wait(); });
    assert.deepEqual(renderer.root.findAllByType('time').map(node => node.props.dateTime), [item.startsAt, item.endsAt]);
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
    await act(async () => {await wait();});
    assert.equal(reads, 3);
    await act(async()=>{ await wait(20); });
    assert.equal(renderer.root.findByProps({'aria-label':'Edit Server title — Product'}).props.href, '/offers/' + item.id + '/edit');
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
    if (queries.length === 3) return old.promise;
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
    await act(async () => { await wait(); });
    await act(async () => renderer.root.findByType('select').props.onChange({ target: { value: 'false' } }));
    await act(async () => { await wait(); });
    await act(async () => { old.resolve(list([item])); });
    assert.deepEqual(queries, [null, null, null, 'false']);
    assert.equal(renderer.root.findByProps({ 'aria-label': 'Edit Archived service' }).props.href.includes('/edit'), true);
  } finally { await act(async () => renderer.unmount()); }
});

test('each filesystem route renders its own screen with the canonical ID or creation mode', async () => {
  const entries = [['', Overview, {}], ['requests',RequestList,{}], ['requests/[id]/edit',RequestEditor,{id:product.id}],
    ['media',MediaList,{}], ['media/upload',MediaUpload,{}], ['settings',Settings,{}], ['settings/edit',Settings,{edit:true}]];
  for (const kind of ['products','categories','brands','use-case-tags','offers','banners','services']) {
    const base = ['categories','brands','use-case-tags'].includes(kind) ? 'taxonomy/'+kind : kind;
    const props = kind==='products' ? {} : {kind};
    entries.push([base,kind==='products'?ProductList:ResourceList,props], [base+'/new',kind==='products'?ProductEditor:ResourceEditor,props],
      [base+'/[id]/edit',kind==='products'?ProductEditor:ResourceEditor,{...props,id:product.id}]);
  }
  for(const [path,component,props] of entries){
    const {default: Page}=await import('../app/(dashboard)/'+(path?path+'/':'')+'page.tsx');
    const result=await Page({params:Promise.resolve({id:product.id})});
    assert.equal(result.type,component,path);
    assert.deepEqual(result.props,props,path);
  }
  const {default:Taxonomy}=await import('../app/(dashboard)/taxonomy/page.tsx');
  assert.throws(()=>Taxonomy(),/REDIRECT:\/taxonomy\/categories/);
  const {default: DashboardLayout} = await import('../app/(dashboard)/layout.tsx');
  const {default: Shell}=await import('../components/DashboardShell.tsx');
  assert.equal(DashboardLayout({children:'screen'}).type,Shell);
});

test('direct product edit scans past page one, loads references once and cancels to its list context', async context => {
  const reads=[];
  context.mock.method(globalThis,'fetch', async(url,init)=>{
    const {pathname,searchParams}=new URL(url);
    assert.equal(pathname,'/api/admin/products');
    assert.equal(init.credentials,'include');
    assert.equal(init.cache,'no-store');
    reads.push(Object.fromEntries(searchParams));
    const page=Number(searchParams.get('page'));
    return response({data:{items:page===1?[]:[product],references:page===1?references:undefined,pagination:{page,total:51,limit:50,totalPages:2}}});
  });
  const Fixture=routed('/products/'+product.id+'/edit?from='+encodeURIComponent('/products?page=2&sort=name'),parts=>
    parts.length===2?element(ProductList):element(ProductEditor,{id:parts[2]}));
  let renderer;
  await act(async()=>{renderer=TestRenderer.create(element(Fixture,{lang:'en'}));});
  try {
    assert.equal(renderer.root.findAllByType('table').length,0);
    assert.equal(renderer.root.findAllByType('form').length,1);
    assert.deepEqual(reads.map(q=>[q.page,q.limit,q.includeReferences]),[['1','50','true'],['2','50',undefined]]);
    await act(async()=>button(renderer.root,'Cancel').props.onClick());
    assert.equal(window.location.pathname+window.location.search,'/products?page=2&sort=name');
    assert.equal(renderer.root.findAllByType('form').length,0);
    await act(async()=>{await wait();});
    assert.equal(reads.at(-1).sort,'name');
  } finally {await act(async()=>renderer.unmount());}
});

test('invalid and missing records never mount mutation controls; denied reads remain distinct', async context => {
  let reads=0,denied=false,malformed=false;
  context.mock.method(globalThis,'fetch',async(url)=>{
    reads++;
    return denied ? response({error:{code:'ADMIN_FORBIDDEN'}},403) : list([],malformed ? 1 : Number(new URL(url).searchParams.get('page')));
  });
  for (const [id,message] of [['invalid','Record not found.'],[product.id,'Record not found.'],[product.id,'Could not load record.'],[product.id,'Access denied.']]){
    denied=message==='Access denied.';
    malformed=message==='Could not load record.';
    const Fixture=routed('/products/'+id+'/edit',()=>element(ProductEditor,{id}));
    let renderer;
    await act(async()=>{renderer=TestRenderer.create(element(Fixture,{lang:'en'}));});
    assert.ok(renderer.root.findByProps({role:'alert'}).children.includes(message));
    assert.equal(renderer.root.findAllByType('form').length,0);
    if(id==='invalid')assert.equal(reads,0);
    await act(async()=>renderer.unmount());
  }
});

test('protected layout gates deep links, retains one session across navigation, and clears children on expiration or logout',async()=>{
  const {default:Shell}=await import('../components/DashboardShell.tsx');
  const start='/products/'+product.id+'/edit?from=%2Fproducts';
  const changes=[];
  const router={replace:(url)=>changes.push(url)};
  const session=deferred();
  let checks=0,signouts=0;
  globalThis.routeAuth={getSession:()=>{checks++;return session.promise;},signOut:async()=>{signouts++;return {error:null};}};
  const previousDoc=globalThis.document,previousStorage=globalThis.localStorage,previousLocation=globalThis.location;
  globalThis.document=Object.assign(new EventTarget(),{documentElement:{}});
  globalThis.localStorage={getItem:()=>null}; globalThis.location=new URL(start,'http://localhost:3001');
  window.location={replace:url=>changes.push(url)};
  const view=path=>element(Navigation.Provider,{value:{router,path,params:new URLSearchParams()}},element(Shell,null,element('p',{id:'private'},'record')));
  let renderer;
  try {
    await act(async()=>{renderer=TestRenderer.create(view('/products/new'));});
    assert.equal(renderer.root.findAllByProps({id:'private'}).length,0);
    await act(async()=>session.resolve({data:{user:{id:product.id}}}));
    assert.equal(renderer.root.findAllByProps({id:'private'}).length,1);
    await act(async()=>renderer.update(view('/services/'+product.id+'/edit')));
    assert.equal(renderer.root.findAllByType('a').find(a=>a.props['aria-current']==='page').props.href,'/services');
    assert.equal(checks,1);
    await act(async()=>window.dispatchEvent(new Event('pixel-store-admin-session-invalid')));
    assert.equal(renderer.root.findAllByProps({id:'private'}).length,0);
    assert.equal(changes.at(-1),'/login?next='+encodeURIComponent(start));
    await act(async()=>renderer.unmount());
    await act(async()=>{renderer=TestRenderer.create(view('/'));});
    await act(async()=>renderer.root.findAllByType('button').find(node=>node.children.includes('تسجيل الخروج')).props.onClick());
    assert.equal(signouts,1);
    assert.equal(changes.at(-1),'/login');
    assert.equal(renderer.root.findAllByProps({id:'private'}).length,0);
  } finally {
    if(renderer)await act(async()=>renderer.unmount());
    globalThis.document=previousDoc;globalThis.localStorage=previousStorage;globalThis.location=previousLocation;
    delete globalThis.routeAuth;
  }
});

test('one confirmed cookie session opens the requested route on the first protected render', async () => {
  const { default: Login } = await import('../app/login/page.tsx');
  const { default: Shell } = await import('../components/DashboardShell.tsx');
  const { LoginTransitionProvider } = await import('../providers/login-transition.tsx');
  const destination = '/taxonomy/use-case-tags?q=office';
  const oldDocument = globalThis.document, oldLocation = window.location;
  globalThis.document = Object.assign(new EventTarget(), {documentElement:{}});
  window.location = new URL('/login?next='+encodeURIComponent(destination),'http://localhost:3001');
  let reads = 0, submissions = 0;
  const session = deferred(), redirects = [];
  globalThis.routeAuth = {
    email:async () => { submissions++; return {data:{user:{id:product.id}}}; },
    getSession:() => { reads++; return session.promise; },
  };
  function Routes() {
    const [path,setPath] = React.useState('/login');
    const router = React.useMemo(()=>({replace(to){redirects.push(to);setPath(to);}}),[]);
    return element(Navigation.Provider,{value:{router,path,params:new URLSearchParams()}},
      path === '/login' ? element(Login) : element(Shell,null,element('article',null,'protected')));
  }
  let view;
  try {
    await act(async()=>{view=TestRenderer.create(element(LoginTransitionProvider,null,element(Routes)));});
    await act(async()=>{ const submit=view.root.findByType('form').props.onSubmit;
      void submit({preventDefault(){}}); void submit({preventDefault(){}});
    });
    assert.equal(submissions,1);
    assert.equal(view.root.findAllByType('article').length,0);
    assert.deepEqual(redirects,[]);
    await act(async()=>session.resolve({data:{user:{id:product.id}}}));
    assert.deepEqual(redirects,[destination]);
    assert.equal(view.root.findByType('article').children[0],'protected');
    assert.equal(view.root.findAllByProps({role:'status'}).length,0);
    assert.equal(reads,1);
  } finally {
    if(view) await act(async()=>view.unmount());
    globalThis.document=oldDocument; window.location=oldLocation; delete globalThis.routeAuth;
  }
});

test('tag list shares paginated reads, links localized products and reports an unresolved association', async context => {
  const tagId='550e8400-e29b-41d4-a716-446655440018';
  const otherId='550e8400-e29b-41d4-a716-446655440019';
  const tag={id:tagId,slug:'gaming',nameAr:'ألعاب',nameEn:'Gaming',createdAt:product.updatedAt,
    updatedAt:product.updatedAt,isActive:true,sortOrder:1,categoryIds:[],_count:{products:2,categories:0}};
  const pages=[];
  context.mock.method(globalThis,'fetch',async (url, init)=>{
    assert.equal(init.credentials,'include');
    const {pathname,searchParams}=new URL(url);
    if(pathname==='/api/admin/taxonomy/use-case-tags') return response({data:{kind:'use-case-tags',
      items:[tag,{...tag,id:otherId,_count:{products:0,categories:0}}],pagination:{page:1,limit:20,total:2,totalPages:1}}});
    assert.equal(pathname,'/api/admin/products');
    const page=Number(searchParams.get('page')); pages.push(page);
    return response({data:{items:page===2?[{...product,useCaseTags:[{id:tagId}]}]:[{...product,id:otherId,useCaseTags:[]}],
      pagination:{page,totalPages:2,limit:50,total:2}}});
  });
  const Screen=routed('/taxonomy/use-case-tags?q=gaming',()=>element(ResourceList,{kind:'use-case-tags'}));
  let view;
  try {
    await act(async()=>{view=TestRenderer.create(element(Screen,{lang:'en'}));});
    await act(async()=>{await wait();});
    await act(async()=>{await wait(30);});
    const href='/products/'+product.id+'/edit?from='+encodeURIComponent('/taxonomy/use-case-tags?q=gaming');
    const link=()=>view.root.findByProps({href}).findByType('bdi');
    assert.equal(link().children[0],'Product');
    assert.ok(view.root.findAllByType('p').some(node=>node.children.includes('Some linked products could not be resolved.')));
    assert.ok(view.root.findAllByType('p').some(node=>node.children.includes('No linked products.')));
    assert.ok(!view.root.findAllByType('a').some(node=>node.props['aria-label']?.includes(tagId)));
    await act(async()=>view.update(element(Screen,{lang:'ar'})));
    assert.equal(link().children[0],'منتج');
    assert.deepEqual(pages,[1,2]);
  } finally { if(view) await act(async()=>view.unmount()); }
});

test('creating an offer serializes the selected product ID and Syria-local inputs to the intended instants', async context => {
  const pagination = {page:1,limit:20,total:1,totalPages:1};
  const writes=[];
  context.mock.method(globalThis,'fetch',async(url,init)=>{
    const path=new URL(url).pathname;
    if(path==='/api/version') return version();
    if(path==='/api/admin/products') return response({data:{items:[product],pagination}});
    assert.equal(path,'/api/admin/offers');
    if(init.method==='POST') {
      writes.push(JSON.parse(init.body));
      return response({error:{code:'OFFER_OVERLAP'}},409);
    }
    return response({data:{items:[],pagination:{...pagination,total:0,totalPages:0},asOf:product.updatedAt}});
  });
  const Screen=routed('/offers/new',()=>element(ResourceEditor,{kind:'offers'}));
  let view;
  try {
    await act(async()=>{view=TestRenderer.create(element(Screen,{lang:'en'}));});
    await act(async()=>{await wait(30);});
    const form=view.root.findByType('form');
    const select=form.findAllByType('select').find(node=>node.findAllByType('option').some(opt=>opt.props.value===product.id));
    assert.equal(select.findByProps({value:product.id}).children[0], 'Product');
    await act(async()=>select.props.onChange({target:{value:product.id}}));
    for(const [label,value] of [['Arabic title','عرض'],['English title','Offer'],['Offer price in USD cents','100'],
      ['Starts at','2027-01-10T03:15'],['Ends at','2027-01-10T04:00']]) {
      const input=form.findAllByType('label').find(node=>node.children.includes(label)).findByType('input');
      await act(async()=>input.props.onChange({target:{value}}));
    }
    await act(async()=>form.props.onSubmit({preventDefault(){}}));
    assert.equal(writes.length,1);
    assert.equal(writes[0].productId, product.id);
    assert.equal(writes[0].startsAt,'2027-01-10T00:15:00.000Z');
    assert.equal(writes[0].endsAt,'2027-01-10T01:00:00.000Z');
    assert.equal(select.props.value,product.id);
    assert.deepEqual(form.findAllByProps({type:'datetime-local'}).map(el=>el.props.value),
      ['2027-01-10T03:15:00.000','2027-01-10T04:00:00.000']);
  } finally { if(view) await act(async()=>view.unmount()); }
});

test('pagination mirrors its chevrons without reversing commands and hides single-page lists', async () => {
  const { default: Controls } = await import('../components/PaginationControls.tsx');
  const pages = [];
  let view;
  try {
    for (const lang of ['ar','en']) {
      const render = totalPages => element(Controls, { lang, page: totalPages === 1 ? 1 : 2, totalPages, onPage: p => pages.push(p) });
      await act(async () => { view = TestRenderer.create(render(4)); });
      const buttons = view.root.findAllByType('button');
      assert.equal(view.root.findByType('nav').props.dir, lang === 'ar' ? 'rtl' : 'ltr');
      assert.match(buttons[0].findByType('svg').props.className, lang === 'ar' ? /chevron-right/ : /chevron-left/);
      buttons.forEach(b => b.props.onClick());
      await act(async () => view.update(render(1)));
      assert.equal(view.toJSON(), null);
      await act(async () => view.unmount());
    }
    assert.deepEqual(pages, [1,3,1,3]);
  } finally { if (view) await act(async () => view.unmount()); }
});

test('long dropdowns search the displayed names while retaining disabled choices and original record IDs', async () => {
  const { selectOptions, matchingSelectOptions, openSelectOnEnter } = await import('../components/AdminSelect.tsx');
  const rows = Array.from({length: 27}, (_, i) => element('option', {key:i, value:'id-' + i, disabled:i === 26}, 'حاسوب Pixel ', i));
  const found = matchingSelectOptions(selectOptions(rows), ' pixel 26 ');
  assert.deepEqual(found, [{value:'id-26', text:'حاسوب Pixel 26', disabled:true}]);
  const actions = [];
  for (const key of ['Tab', 'Escape', 'Enter']) openSelectOnEnter({ key, preventDefault: () => actions.push('prevent submit'),
    currentTarget: {click: () => actions.push('open')} });
  assert.deepEqual(actions, ['prevent submit', 'open']);
});

test('inline gallery holds the form during upload, suppresses double selection and adds only to the draft', async context => {
  const file = new File([new Uint8Array([137,80,78,71,13,10,26,10])], 'qa.png', {type:'image/png'});
  const gate = deferred();
  const id = '550e8400-e29b-41d4-a716-446655440019';
  const receipt = {id,publicId:'media/fixture',url:'https://example.com/fixture.png',sizeBytes:8,mimeType:'image/png'};
  const writes=[];
  context.mock.method(globalThis,'fetch',async(url,init)=>{
    const path=new URL(url).pathname;
    if(path==='/api/version') return version();
    if(path==='/api/admin/media'){
      if(init.method==='POST'){writes.push(path);return gate.promise;}
      return response({data:{items:[{...receipt,status:'READY',createdAt:product.updatedAt,updatedAt:product.updatedAt}],pagination:{page:1,limit:5,total:1,totalPages:1}}});
    }
    if(init.method==='PATCH')writes.push(path);
    return list();
  });
  const renderer=await mount();
  try {
    await edit(renderer);
    const input=renderer.root.findByProps({type:'file'});
    const select=()=>input.props.onChange({currentTarget:{files:[file],value:''}});
    await act(async()=>{select();select();await wait(30);});
    const form=renderer.root.findByType('form');
    assert.equal(form.findByType('fieldset').props.disabled,true);
    await act(async()=>form.props.onSubmit({preventDefault(){}}));
    assert.deepEqual(writes,['/api/admin/media']);
    await act(async()=>{gate.resolve(response({data:{item:receipt}},201));await wait(30);});
    const gallery=renderer.root.findByProps({'aria-label':'Product images'});
    assert.equal(form.findByType('fieldset').props.disabled,false);
    assert.ok(gallery.findAllByType('span').some(el=>el.children.includes('Main image')));
    const remove=gallery.findByProps({'aria-label':'Remove image 1'});
    assert.equal(remove.props.type,'button');
    assert.equal(remove.props.title,'Remove image 1');
    await act(async()=>remove.props.onClick());
    assert.equal(gallery.findAllByProps({className:'gallery-card'}).length,0);
    assert.deepEqual(writes,['/api/admin/media']);
  } finally {await act(async()=>renderer.unmount());}
});

test('the shared gallery explains creation in both languages and exposes uploads only for existing records', async () => {
  const { default: Gallery } = await import('../components/admin/GalleryEditor.tsx');
  for (const productGallery of [true, false]) {
    for (const lang of ['ar', 'en']) {
      const title = productGallery ? (lang === 'ar' ? 'صور المنتج' : 'Product images') : (lang === 'ar' ? 'صور الخدمة' : 'Service images');
      const render = creating => element(Gallery, { lang, creating, productGallery, value: [], onChange: noop, ownerId: 'fixture' });
      let view;
      try {
        await act(async () => { view = TestRenderer.create(render(true)); });
        assert.equal(view.root.findByType('section').props['aria-label'], title);
        assert.equal(view.root.findAllByType('button').length, 0);
        assert.match(view.root.findByType('p').children.join(''), lang === 'ar' ? /بعد إنشاء/ : /After creating/);
        await act(async () => view.update(render(false)));
        assert.equal(view.root.findByProps({ type: 'file' }).props.multiple, true);
        const add = view.root.findByProps({ className: 'gallery-add' });
        assert.ok(add.children.includes(lang === 'ar' ? 'إضافة صور' : 'Add images'));
        assert.equal(add.props.type, 'button');
      } finally { if (view) await act(async () => view.unmount()); }
    }
  }
});

test('offer product picker keeps an off-page selection and requests only the filtered five-item page',async context=>{
  const {default:Picker}=await import('../features/products/ProductPicker.tsx');
  const queries=[];
  const other={...product,id:'550e8400-e29b-41d4-a716-446655440021',name:{ar:'ثان',en:'Second'}};
  context.mock.method(globalThis,'fetch',async url=>{
    const query=new URL(url).searchParams;
    queries.push(Object.fromEntries(query));
    const page=Number(query.get('page'));
    return response({data:{items:[page===1 && !query.get('q') ? product:other],pagination:{page,limit:5,total:query.get('q')?1:6,totalPages:query.get('q')?1:2}}});
  });
  let selected,view;
  function Harness(){const [value,setValue]=React.useState('');selected=value;return element(Picker,{lang:'en',value,onChange:setValue});}
  try{
    await act(async()=>{view=TestRenderer.create(element(Harness));});
    await act(async()=>{await wait(20);});
    assert.equal(queries.length,1);
    await act(async()=>view.root.findByType('select').props.onChange({target:{value:product.id}}));
    await act(async()=>view.root.findByProps({'aria-label':'Next page'}).props.onClick());
    await act(async()=>{await wait(20);});
    assert.equal(selected,product.id);
    assert.ok(view.root.findAllByType('bdi').some(node=>node.children.includes('Product')));
    const search = view.root.findByProps({type:'search'});
    let prevented = false;
    search.props.onKeyDown({ key: 'Enter', preventDefault() { prevented = true; } });
    assert.ok(prevented);
    await act(async()=>search.props.onChange({target:{value:'Second'}}));
    await act(async()=>{await wait();});
    assert.deepEqual(queries.map(q=>[q.page,q.limit,q.q]),[['1','5',undefined],['2','5',undefined],['1','5','Second']]);
    assert.equal(view.root.findAllByType('nav').length,0);
    assert.equal(selected,product.id);
  } finally{if(view)await act(async()=>view.unmount());}
});
