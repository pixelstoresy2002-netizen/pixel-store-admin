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
    const candidate = specifier.startsWith('@/') ? resolve(srcRoot, specifier.slice(2)) : specifier.startsWith('.') && context.parentURL?.startsWith('file:') ? resolve(dirname(fileURLToPath(context.parentURL)), specifier) : null;
    if (candidate && !existsSync(candidate)) for (const suffix of ['.ts', '.tsx']) if (existsSync(candidate + suffix)) return nextResolve(pathToFileURL(candidate + suffix).href, context);
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (!url.endsWith('.tsx')) return nextLoad(url, context);
    const source = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    return { format: 'module', source, shortCircuit: true };
  },
});
const { default: Editor } = await import('../components/admin/ProductAttributesEditor.tsx');
const { draftFromProduct } = await import('./product-editor.ts');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
const button = (renderer, text) => renderer.root.findAllByType('button').find(node => node.children.includes(text));
const click = (renderer, text) => act(async () => button(renderer, text).props.onClick({ currentTarget: null }));
const fill = (renderer, label, value) => act(async () => renderer.root.findAllByType('label')
  .find(node => node.children.includes(label)).findByType('input').props.onChange({ target: { value } }));
const reference = { definitionId: '550e8400-e29b-41d4-a716-446655440012', valueId: '550e8400-e29b-41d4-a716-446655440013',
  name: { ar: 'اتصال', en: 'Connection' }, value: { ar: 'لاسلكي', en: 'Wireless' } };
const product = { id: 'p', slug: 'item', name: { ar: 'منتج', en: 'Product' }, description: { ar: 'وصف', en: 'Description' },
  condition: 'NEW', isActive: false, stockStatus: 'IN_STOCK', priceUsdCents: 100, category: { id: 'accessory' }, brand: { id: 'b' },
  attributes: [{ ...reference, id: '550e8400-e29b-41d4-a716-446655440016', sortOrder: 0 }], updatedAt: '2026-12-01T00:00:00Z' };
async function mount(initial, item) {
  let latest;
  function Harness({ lang }) {
    const [draft, setDraft] = React.useState(initial);
    latest = draft;
    return React.createElement(Editor, { product: item, draft, lang, onChange: setDraft });
  }
  let view;
  await act(async () => { view = TestRenderer.create(React.createElement(Harness, { lang: 'en' })); });
  return { view, draft: () => latest, language: lang => act(async () => view.update(React.createElement(Harness, { lang }))) };
}

test('empty create and accessory edit offer one local entry action without fetching or displaying global references', async context => {
  const fetch = context.mock.method(globalThis, 'fetch', () => { throw Error('unexpected directory read'); });
  for (const item of [undefined, { ...product, attributes: [] }]) {
    const { view, draft } = await mount({ attributes: [] }, item);
    assert.ok(view.root.findAllByType('p').some(node => node.children.includes('No specifications added.')));
    assert.equal(view.root.findAllByType('input').length, 0);
    await click(view, 'Add specification');
    assert.equal(view.root.findAllByType('input').length, 4);
    await click(view, 'Add');
    assert.ok(view.root.findByProps({ role: 'alert' }));
    await fill(view, 'Arabic specification name', 'الطول');
    await click(view, 'Cancel');
    assert.deepEqual(draft().attributes, []);
    assert.equal(draft().pendingSpecification, undefined);
    await act(async () => view.unmount());
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('direct entry, edit, cancel, duplicate validation, ordering and removal preserve bilingual draft and association identity', async () => {
  const { view, draft, language } = await mount(draftFromProduct(product), product);
  await click(view, 'Edit');
  await fill(view, 'Arabic value', 'سلكي');
  await fill(view, 'English value (optional)', 'Wired');
  await click(view, 'Apply changes');
  assert.equal(draft().attributes[0].id, product.attributes[0].id);
  assert.equal(draft().attributes[0].definitionId, reference.definitionId);
  assert.equal(draft().attributes[0].valueId, undefined);
  await click(view, 'Add specification');
  await fill(view, 'Arabic specification name', ' اتصال ');
  await fill(view, 'Arabic value', '1');
  await click(view, 'Add');
  assert.equal(draft().attributes.length, 1);
  assert.ok(view.root.findByProps({ role: 'alert' }));
  await fill(view, 'Arabic specification name', 'طول السلك');
  await language('ar');
  assert.equal(draft().pendingSpecification.nameAr, 'طول السلك');
  await click(view, 'إضافة');
  await act(async () => view.root.findByProps({ 'aria-label': 'نقل للأعلى 2' }).props.onClick());
  assert.equal(draft().attributes[0].nameAr, 'طول السلك');
  await act(async () => view.root.findByProps({ 'aria-label': 'إزالة طول السلك' }).props.onClick());
  await language('en');
  await click(view, 'Edit');
  await fill(view, 'Arabic specification name', 'طريقة التوصيل');
  await click(view, 'Apply changes');
  const { buildAttributeConfiguration } = await import('./product-editor.ts');
  assert.deepEqual(buildAttributeConfiguration(product, draft()).items, [{ id: product.attributes[0].id, nameAr:'طريقة التوصيل', nameEn:'Connection', valueAr:'سلكي', valueEn:'Wired', sortOrder:0 }]);
  await act(async () => view.unmount());
});

test('changing category keeps laptop values visible for review without clearing or offering unrelated inputs', async () => {
  const item = { ...product, laptopSpecs: { processor:'i7', memory:null, storage:null, display:null } };
  const { view, draft } = await mount({ ...draftFromProduct(item), categoryId:'cables' }, item);
  assert.equal(view.root.findAllByType('input').length, 0);
  assert.match(JSON.stringify(view.toJSON()), /i7/);
  const { buildPatchPayload } = await import('./product-editor.ts');
  assert.deepEqual(buildPatchPayload(item, draft()), { id:item.id, expectedUpdatedAt:item.updatedAt, categoryId:'cables' });
  await act(async () => view.unmount());
});

test('one specification row groups overlapping device values and preserves both until explicitly edited', async () => {
  const item = { attributes: [{ id:'550e8400-e29b-41d4-a716-446655440011', definitionId:'550e8400-e29b-41d4-a716-446655440012', valueId:'550e8400-e29b-41d4-a716-446655440013', sortOrder:0,
    name:{ar:'الذاكرة',en:'Memory'}, value:{ar:'16 GB',en:null} }],
    laptopSpecs:{ processor:null, memory:'32 GB', storage:null, display:null } };
  const initial = { attributes:[{key:'a',id:'550e8400-e29b-41d4-a716-446655440011',definitionId:'550e8400-e29b-41d4-a716-446655440012',valueId:'550e8400-e29b-41d4-a716-446655440013',nameAr:'الذاكرة',nameEn:'Memory',valueAr:'16 GB',valueEn:''}], laptopSpecs:item.laptopSpecs };
  let draft = initial;
  function Harness() {
    const [value, setValue] = React.useState(initial);
    draft = value;
    return React.createElement(Editor, {lang:'en',product:item,draft:value,onChange:setValue});
  }
  let renderer;
  try {
    await act(async () => { renderer = TestRenderer.create(React.createElement(Harness)); });
    const rows = renderer.root.findAllByType('li');
    assert.equal(rows.length, 1);
    const alternate = rows[0].findByType('details').findByType('input');
    assert.equal(alternate.props.value, '32 GB');
    await act(async () => alternate.props.onChange({ target:{value:''} }));
    assert.equal(draft.laptopSpecs.memory, null);
    assert.deepEqual(draft.attributes, initial.attributes);
  } finally { if (renderer) await act(async () => renderer.unmount()); }
});
