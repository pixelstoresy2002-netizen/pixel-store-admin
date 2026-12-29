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
const wait = () => new Promise((done) => setTimeout(done, 30));
const button = (renderer, text) => renderer.root.findAllByType('button').find((node) => node.children.includes(text));

test('read-only references offer retry and pagination without modifying the draft', async (context) => {
  const calls = []; let changes = 0;
  context.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), method: init?.method });
    if (calls.length === 1) return new Response(JSON.stringify({ error: { code: 'ADMIN_ATTRIBUTES_UNAVAILABLE', message: 'Unavailable' } }), { status: 503 });
    const page = Number(new URL(String(url)).searchParams.get('page'));
    return new Response(JSON.stringify({ data: { items: page === 1 ? [{ definitionId: 'd', valueId: 'v', name: { ar: 'اتصال', en: null }, value: { ar: 'لاسلكي', en: null } }] : [], pagination: { page, limit: 50, total: 1, totalPages: 2 } } }), { status: 200 });
  });
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(Editor, { lang: 'en', draft: {}, onChange: () => changes++ })); });
  await act(async () => { button(renderer, 'Add specification').props.onClick(); await wait(); });
  const toggle = button(renderer, 'Close picker');
  assert.equal(toggle.props['aria-expanded'], true);
  assert.ok(renderer.root.findAllByProps({ id: toggle.props['aria-controls'] }).length);
  await act(async () => { await wait(); });
  assert.equal(renderer.root.findAllByProps({ role: 'alert' }).length, 1);
  await act(async () => { button(renderer, 'Retry').props.onClick(); await wait(); });
  await act(async () => { await wait(); });
  assert.ok(renderer.root.findAllByType('li').length);
  await act(async () => { renderer.root.findByProps({ 'aria-label': 'Next page' }).props.onClick(); await wait(); });
  await act(async () => { await wait(); });
  assert.ok(renderer.root.findAllByType('p').some((node) => node.children.includes('No matching specifications.')));
  assert.equal(changes, 0);
  assert.deepEqual(calls.map((call) => call.method), [undefined, undefined, undefined]);
  assert.match(calls[2].url, /page=2&limit=50$/);
  await act(async () => { renderer.unmount(); });
});

test('editable draft supports canonical selection, explicit text creation, ordering and removal', async (context) => {
  const reference = { definitionId: '550e8400-e29b-41d4-a716-446655440012', valueId: '550e8400-e29b-41d4-a716-446655440013', name: { ar: 'اتصال', en: null }, value: { ar: 'لاسلكي', en: 'Wireless' } };
  const alternate = { ...reference, valueId: '550e8400-e29b-41d4-a716-446655440014', value: { ar: 'سلكي', en: 'Wired' } };
  const product = { id: 'p', sku: 'SKU', slug: 'item', name: { ar: 'منتج', en: 'Product' }, description: { ar: 'وصف', en: 'Description' }, condition: 'NEW', isActive: false, stockStatus: 'IN_STOCK', priceUsdCents: 100, category: { id: 'c' }, brand: { id: 'b' }, variants: { enabled: false, axisName: null, items: [], representative: null }, attributes: [{ ...reference, id: '550e8400-e29b-41d4-a716-446655440016', sortOrder: 0 }], updatedAt: '2026-12-01T00:00:00Z' };
  context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ data: { items: [reference, alternate], pagination: { page: 1, limit: 50, total: 2, totalPages: 1 } } }), { status: 200 }));
  let latest;
  function Harness({ lang }) { const [draft, setDraft] = React.useState(() => draftFromProduct(product)); latest = draft; return React.createElement(Editor, { product, draft, lang, onChange: setDraft }); }
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(Harness, { lang: 'en' })); });
  await act(async () => { button(renderer, 'Add specification').props.onClick(); await wait(); });
  await act(async () => { await wait(); });
  await act(async () => { button(renderer, 'Change value').props.onClick(); });
  assert.equal(latest.attributes[0].valueId, undefined);
  assert.equal(latest.attributes[0].id, product.attributes[0].id);
  assert.ok(renderer.root.findByProps({ 'aria-label': 'Arabic specification name 1' }).props.readOnly);
  await act(async () => { renderer.root.findByProps({ 'aria-label': 'Remove 1' }).props.onClick(); });
  await act(async () => { button(renderer, 'Add').props.onClick(); });
  assert.equal(latest.attributes[0].id, product.attributes[0].id);
  assert.equal(latest.attributes[0].definitionId, reference.definitionId);
  assert.equal(button(renderer, 'Added'), undefined);
  assert.ok(renderer.root.findAllByType('span').some(node => node.children.includes('Added')));
  await act(async () => { button(renderer, 'Change').props.onClick(); });
  assert.equal(latest.attributes[0].valueId, alternate.valueId);
  assert.equal(latest.attributes.length, 1);
  await act(async () => { button(renderer, 'Enter a new specification').props.onClick(); });
  const labels = renderer.root.findAllByType('label');
  const arabicName = labels.find((node) => node.children.includes('Arabic specification name')).findByType('input');
  const arabicValue = labels.find((node) => node.children.includes('Arabic value')).findByType('input');
  await act(async () => { arabicName.props.onChange({ target: { value: 'الذاكرة' } }); });
  await act(async () => { arabicValue.props.onChange({ target: { value: '16 GB' } }); });
  assert.equal(latest.attributeCreateMissing, true);
  assert.ok(!renderer.root.findAllByType('input').some(node => node.props.type === 'checkbox'));
  await act(async () => { renderer.root.findAllByType('button').find((node) => node.props['aria-label'] === 'Move up 2').props.onClick(); });
  assert.equal(latest.attributes[0].nameAr, 'الذاكرة');
  await act(async () => { renderer.update(React.createElement(Harness, { lang: 'ar' })); });
  assert.equal(latest.attributes[0].valueAr, '16 GB');
  await act(async () => { renderer.root.findAllByType('button').find((node) => node.props['aria-label'] === 'إزالة 2').props.onClick(); });
  assert.equal(latest.attributes.length, 1);
  await act(async () => { renderer.unmount(); });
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
