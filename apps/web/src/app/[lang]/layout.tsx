import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { ThemeScript } from '@/components/ThemeScript';
import { getDict } from '@/i18n';
import { env } from '@/lib/env';
import { fontVariables } from '@/lib/fonts';
import { LOCALES, isLocale } from '@/lib/locale';
import '../globals.css';

// Only en and hi exist; anything else is a 404 (checked below), and child pages may render on demand.
export const dynamicParams = true;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  const d = getDict(isLocale(lang) ? lang : 'en');
  return {
    metadataBase: new URL(env.siteUrl),
    title: { default: d.meta.defaultTitle, template: `%s · ${d.meta.siteName}` },
    description: d.meta.description,
    applicationName: d.meta.siteName,
    icons: { icon: '/favicon.svg' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5efe3' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1310' },
  ],
};

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const d = getDict(lang);
  return (
    <html lang={lang} className={fontVariables} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <a className="skip-link" href="#main">
          {d.common.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
