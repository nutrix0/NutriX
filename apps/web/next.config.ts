import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

/**
 * Content Security Policy. Inline scripts are limited to the tiny theme bootstrap and JSON-LD, so
 * 'unsafe-inline' is kept for scripts until nonces are wired (see docs/web.md); everything else is
 * same-origin, except Razorpay on the checkout page. The browser never talks to the NutriX API
 * directly: the BFF does, server-side.
 */
const baseCsp = {
  'default-src': ["'self'"],
  'script-src': ["'self'", "'unsafe-inline'", ...(isProd ? [] : ["'unsafe-eval'"])],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'frame-src': ["'none'"],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'object-src': ["'none'"],
};

type Csp = typeof baseCsp;
const render = (policy: Csp) =>
  Object.entries(policy)
    .map(([k, v]) => `${k} ${v.join(' ')}`)
    .join('; ');

const csp = render(baseCsp);

/**
 * Razorpay's checkout (script, payment iframe, its API calls and bank logos) is allowed only on the
 * checkout page, so every other page keeps the strict policy above.
 */
const checkoutCsp = render({
  ...baseCsp,
  'script-src': [...baseCsp['script-src'], 'https://checkout.razorpay.com'],
  'img-src': [...baseCsp['img-src'], 'https://*.razorpay.com'],
  'connect-src': [...baseCsp['connect-src'], 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
  'frame-src': ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
});

const config: NextConfig = {
  // The e2e stack builds into its own folder, so it never disturbs a running `next dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@nutrix/api'],
  // The site's CSS is small (≈15 KB); inlining it removes render-blocking requests on first visit.
  experimental: { inlineCss: true },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
        ],
      },
      // Later entries override earlier ones for the same header (Next.js), so this only widens the
      // policy on the checkout page, in both languages.
      ...['/app/billing/checkout', '/hi/app/billing/checkout'].map((source) => ({
        source,
        headers: [{ key: 'Content-Security-Policy', value: checkoutCsp }],
      })),
    ];
  },
};

export default config;
