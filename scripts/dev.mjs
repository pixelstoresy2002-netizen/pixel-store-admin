import { createLoopbackServer } from './loopback-server.mjs';

process.env.NODE_ENV ??= 'development';
if (process.env.NODE_ENV !== 'development' || process.env.VERCEL || process.env.VERCEL_ENV) {
  throw new Error('The loopback development server requires a local development environment.');
}
process.env.PIXEL_LOOPBACK_SERVER = '1';
const { default: next } = await import('next');
const app = next({ dev: true, hostname: '127.0.0.1', port: 3001 });
await app.prepare();
createLoopbackServer(app.getRequestHandler()).listen(3001, '127.0.0.1', () => {
  console.log('Pixel Store Admin: http://localhost:3001');
});
