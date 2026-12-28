import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { parse } from 'node:url';
import test from 'node:test';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from 'next/constants.js';
import nextProxy from 'next/dist/server/lib/router-utils/proxy-request.js';
import nextConfig from '../next.config.mjs';
import { createLoopbackServer } from './loopback-server.mjs';

test('only the local development launcher enables matching browser and server routing', async t => {
  const upstream = 'https://api.pixelstoreonline.com';
  const direct = 'https://configured-api.example.invalid';
  for (const [phase, mode, launcher, vercel, vercelEnv, enabled] of [
    [PHASE_DEVELOPMENT_SERVER, 'development', '1', '', '', true],
    [PHASE_DEVELOPMENT_SERVER, 'development', '', '', '', false],
    [PHASE_DEVELOPMENT_SERVER, 'development', '1', '1', '', false],
    [PHASE_DEVELOPMENT_SERVER, 'development', '1', '', 'preview', false],
    [PHASE_DEVELOPMENT_SERVER, 'production', '1', '', '', false],
    [PHASE_PRODUCTION_BUILD, 'development', '1', '', '', false],
    [PHASE_PRODUCTION_BUILD, 'production', '1', '1', 'production', false],
    [PHASE_PRODUCTION_SERVER, 'production', '1', '', '', false],
  ]) {
    await t.test([phase, mode, launcher, vercel, vercelEnv].join('/'), async t => {
      const saved = { ...process.env };
      try {
        Object.assign(process.env, { NODE_ENV: mode, PIXEL_LOOPBACK_SERVER: launcher, VERCEL: vercel,
          VERCEL_ENV: vercelEnv, NEXT_PUBLIC_API_BASE_URL: direct });
        const config = nextConfig(phase);
        Object.assign(process.env, config.env);
        const { apiBaseUrl } = await import('../src/lib/api.ts?' + encodeURIComponent(t.name));
        assert.equal(apiBaseUrl, enabled ? 'http://localhost:3001' : direct);
        if (enabled) {
          const routes = await config.rewrites();
          for (const route of routes) assert.equal(route.destination, upstream + route.source);
          for (const path of ['/api/auth/sign-in/email', '/api/auth/get-session', '/api/auth/sign-out',
            '/api/admin/:path*', '/api/version', '/openapi.json']) {
            assert.ok(routes.some(r => r.source === path));
          }
        } else assert.equal(config.rewrites, undefined);
      } finally {
        for (const k of ['NODE_ENV', 'PIXEL_LOOPBACK_SERVER', 'VERCEL', 'VERCEL_ENV', 'NEXT_PUBLIC_API_BASE_URL', 'PIXEL_CLIENT_LOOPBACK']) {
          if (saved[k] === undefined) delete process.env[k];
          else process.env[k] = saved[k];
        }
      }
    });
  }
});

test('Next forwards session cookies, Set-Cookie headers and Origin across the local boundary', async t => {
  const cookies = ['__Secure-pixel-store-admin.session_token=fixture; Path=/; Secure; HttpOnly; SameSite=Lax',
    'pixel-store-admin.session_data=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax'];
  let received;
  const upstream = createServer((req, res) => {
    received = { origin: req.headers.origin, cookie: req.headers.cookie, forwarded: req.headers.forwarded };
    res.writeHead(200, { 'Set-Cookie': cookies, 'Cache-Control': 'public, max-age=60' }).end('null');
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  t.after(() => upstream.close());
  const front = createLoopbackServer((req, res) => nextProxy.proxyRequest(req, res,
    parse('http://127.0.0.1:' + upstream.address().port + req.url), undefined));
  front.listen(0, '127.0.0.1');
  await once(front, 'listening');
  t.after(() => front.close());
  const get = host => new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: front.address().port, path: '/api/auth/get-session',
      headers: { host, origin: 'http://localhost:3001', forwarded: 'test-only',
        cookie: 'unrelated=private-fixture; __Secure-better-auth.session_token=other-app; __Secure-pixel-store-admin.session_token=fixture; pixel-store-admin.session_data.0=chunk' } }, res => {
      res.resume();
      res.on('end', () => resolve(res));
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal((await get('example.invalid')).statusCode, 403);
  assert.equal(received, undefined);
  const res = await get('localhost:3001');
  assert.equal(res.statusCode, 200);
  assert.deepEqual(received, { origin: 'http://localhost:3001', cookie: '__Secure-pixel-store-admin.session_token=fixture; pixel-store-admin.session_data.0=chunk', forwarded: undefined });
  assert.deepEqual(res.headers['set-cookie'], cookies);
  assert.equal(res.headers['cache-control'], 'private, no-store');
});
