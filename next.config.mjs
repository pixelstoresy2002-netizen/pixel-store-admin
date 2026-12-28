import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

export default function nextConfig(phase) {
  const localProxy = phase === PHASE_DEVELOPMENT_SERVER &&
    process.env.NODE_ENV === 'development' && !process.env.VERCEL && !process.env.VERCEL_ENV &&
    process.env.PIXEL_LOOPBACK_SERVER === '1';

  const config = {
    reactStrictMode: true,
    env: { PIXEL_CLIENT_LOOPBACK: localProxy ? '1' : '0' },
  };
  if (!localProxy) return config;

  const paths = [
    '/api/auth/sign-in/email', '/api/auth/get-session', '/api/auth/sign-out',
    '/api/admin/:path*', '/api/version', '/openapi.json', '/api/content', '/api/services/:slug',
  ];
  return {
    ...config,
    logging: { incomingRequests: false },
    async rewrites() {
      return paths.map(source => ({
        source,
        destination: 'https://api.pixelstoreonline.com' + source,
      }));
    },
  };
}
