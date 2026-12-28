import { createServer, ServerResponse } from 'node:http';

// External rewrites copy upstream headers after Next's configured headers.
// Enforce no-store even when an upstream error is marked public/cacheable.
class LocalResponse extends ServerResponse {
  setHeader(name, value) {
    if (this.req.url?.startsWith('/api/') && name.toLowerCase() === 'cache-control') {
      return super.setHeader(name, 'private, no-store');
    }
    return super.setHeader(name, value);
  }
}

export function createLoopbackServer(handle) {
  return createServer({ ServerResponse: LocalResponse }, (req, res) => {
    if (req.headers.host !== 'localhost:3001') {
      res.writeHead(403, { 'Cache-Control': 'no-store' }).end();
      return;
    }
    if (req.url?.startsWith('/api/') || req.url?.split('?')[0] === '/openapi.json') {
      res.setHeader('Cache-Control', 'private, no-store');
      // Only trust forwarding metadata produced by this server.
      for (const key of Object.keys(req.headers)) {
        if (key === 'forwarded' || key.startsWith('x-forwarded-')) delete req.headers[key];
      }
      // The deployed Better Auth cookiePrefix is "pixel-store-admin".
      // Other applications on localhost may have their own host-only cookies.
      if (req.headers.cookie) {
        const authCookies = req.headers.cookie.split(';').map(c => c.trim())
          .filter(c => /^(?:__Secure-|__Host-)?pixel-store-admin\.[\w.-]+=/.test(c));
        if (authCookies.length) req.headers.cookie = authCookies.join('; ');
        else delete req.headers.cookie;
      }
    }
    return handle(req, res);
  });
}
