import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

/**
 * The staff dashboard is never indexed, never framed, and talks only to itself: the BFF calls the
 * NutriX API server-side, so the browser needs no third-party origins at all. Inline scripts are
 * limited to the theme bootstrap (see docs/admin-dashboard.md).
 */
const csp = Object.entries({
  'default-src': ["'self'"],
  'script-src': ["'self'", "'unsafe-inline'", ...(isProd ? [] : ["'unsafe-eval'"])],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'frame-src': ["'none'"],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'object-src': ["'none'"],
})
  .map(([k, v]) => `${k} ${v.join(' ')}`)
  .join('; ');

const config: NextConfig = {
  // The e2e stack builds into its own folder, so it never disturbs a running `next dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@nutrix/api'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
        ],
      },
      // Pages and actions carry personal data: never stored by the browser or a proxy. Hashed static
      // assets keep Next's own long-lived caching.
      { source: '/((?!_next/static|favicon.svg).*)', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
    ];
  },
};

export default config;
