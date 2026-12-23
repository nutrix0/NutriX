'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Logo';

const TEXT = {
  en: {
    title: 'We couldn’t find that page',
    body: 'The link may be old or mistyped.',
    home: 'Go to the home page',
    links: [
      ['/exercises', 'Exercises'],
      ['/foods', 'Foods'],
      ['/blog', 'Journal'],
    ],
  },
  hi: {
    title: 'यह पेज नहीं मिला',
    body: 'लिंक पुराना हो सकता है या उसमें टाइपिंग की ग़लती हो सकती है।',
    home: 'होम पेज पर जाएँ',
    links: [
      ['/exercises', 'व्यायाम'],
      ['/foods', 'खाद्य'],
      ['/blog', 'लेख'],
    ],
  },
} as const;

/**
 * The 404 page. It picks its language from the address in the browser, so the not-found boundary
 * needs no request data and every other page can stay static.
 */
export function NotFoundView() {
  const pathname = usePathname() ?? '/';
  const hi = pathname === '/hi' || pathname.startsWith('/hi/');
  const t = TEXT[hi ? 'hi' : 'en'];
  const p = (path: string) => (hi ? `/hi${path === '/' ? '' : path}` : path);
  return (
    <main id="main" className="container page-body reading" lang={hi ? 'hi' : 'en'}>
      <Logo href={p('/')} />
      <p className="overline not-found-code">404</p>
      <h1>{t.title}</h1>
      <hr className="rule" />
      <p className="muted">{t.body}</p>
      <p>
        <Link href={p('/')} className="btn btn-primary">
          {t.home}
        </Link>
      </p>
      <ul className="inline-links">
        {t.links.map(([href, label]) => (
          <li key={href}>
            <Link href={p(href)}>{label}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
