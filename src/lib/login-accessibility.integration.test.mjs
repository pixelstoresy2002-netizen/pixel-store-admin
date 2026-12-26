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
    if (specifier === 'next/navigation') return { url: 'data:text/javascript,export const useRouter = () => ({replace(){}})', shortCircuit: true };
    if (specifier === '@/lib/auth-client') return { url: 'data:text/javascript,export const authClient = {signIn:{email:()=>globalThis.signInForTest()},getSession:async()=>({data:null})}', shortCircuit: true };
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
const { default: LoginPage } = await import('../app/login/page.tsx');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('login announces pending state and associates a session error with the form', async () => {
  let complete;
  globalThis.signInForTest = () => new Promise((resolvePromise) => { complete = resolvePromise; });
  let renderer;
  try {
    await act(async () => { renderer = TestRenderer.create(React.createElement(LoginPage)); });
    const form = renderer.root.findByType('form');
    assert.equal(form.props['aria-label'], 'Admin sign in');
    await act(async () => { form.props.onSubmit({ preventDefault() {} }); });
    assert.equal(form.props['aria-busy'], true);
    assert.equal(renderer.root.findByType('button').props.disabled, true);
    await act(async () => { complete({}); });
    const alert = renderer.root.findByProps({ role: 'alert' });
    assert.equal(form.props['aria-describedby'], alert.props.id);
    assert.equal(form.props['aria-busy'], false);
    assert.equal(renderer.root.findAllByType('label').length, 2);
    await act(async () => { renderer.unmount(); });
  } finally { delete globalThis.signInForTest; }
});
