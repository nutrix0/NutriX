import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

export default function robots(): MetadataRoute.Robots {
  const base = env.siteUrl.replace(/\/$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/app',
          '/hi/app',
          '/login',
          '/hi/login',
          '/register',
          '/hi/register',
          '/reset-password',
          '/hi/reset-password',
          '/delete-account/confirm',
          '/hi/delete-account/confirm',
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
