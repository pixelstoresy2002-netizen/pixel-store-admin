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

const { default: SettingsView } = await import('../components/admin/SettingsView.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
const settings = { storeName: { ar: 'متجر', en: 'Store' }, storeDescription: { ar: 'وصف', en: 'Description' }, usdToSypRate: 100, contact: { phone: null, whatsapp: null, email: null, address: { ar: 'عنوان', en: 'Address' }, facebook: null, instagram: null } };
const wait = () => new Promise((done) => setTimeout(done, 20));

test('incomplete settings show an error and retry renders valid data in both languages', async (context) => {
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ data: { settings: ++calls === 1 ? {} : settings } }), { status: 200 }));
  let renderer;
  await act(async () => { renderer = TestRenderer.create(React.createElement(SettingsView, { lang: 'en' })); await wait(); });
  await act(async () => { await wait(); });
  assert.equal(renderer.root.findAllByProps({ role: 'alert' }).length, 1);
  assert.equal(renderer.root.findAllByType('dl').length, 0);
  await act(async () => { renderer.root.findByType('button').props.onClick(); await wait(); });
  assert.equal(calls, 2);
  assert.ok(renderer.root.findAllByType('dd').some((node) => node.children.includes('Store')));
  await act(async () => { renderer.update(React.createElement(SettingsView, { lang: 'ar' })); });
  assert.equal(renderer.root.findByType('section').props.dir, 'rtl');
  assert.ok(renderer.root.findAllByType('dd').some((node) => node.children.includes('متجر')));
  assert.equal(renderer.root.findAllByType('button').length, 0);
  await act(async () => { renderer.unmount(); });
});
