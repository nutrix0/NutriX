'use client';

import { useParams } from 'next/navigation';
import { useEffect } from 'react';

const TEXT = {
  en: {
    title: 'Something went wrong',
    body: 'We couldn’t load this page. Check your connection and try again.',
    retry: 'Try again',
    home: 'Go to the home page',
  },
  hi: {
    title: 'कुछ गड़बड़ हो गई',
    body: 'यह पेज लोड नहीं हो सका। अपना कनेक्शन जाँचें और फिर से कोशिश करें।',
    retry: 'फिर से कोशिश करें',
    home: 'होम पेज पर जाएँ',
  },
};

/** Error boundary for every page: explains, offers a retry, and never shows technical details. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const params = useParams<{ lang?: string }>();
  const lang = params?.lang === 'hi' ? 'hi' : 'en';
  const t = TEXT[lang];
  useEffect(() => {
    console.error(error.digest ?? error.message);
  }, [error]);
  return (
    <main id="main" className="container page-body reading" lang={lang}>
      <h1>{t.title}</h1>
      <hr className="rule" />
      <p className="muted" role="alert">
        {t.body}
      </p>
      <p className="actions-row">
        <button type="button" className="btn btn-primary" onClick={reset}>
          {t.retry}
        </button>{' '}
        <a href={lang === 'hi' ? '/hi' : '/'} className="btn btn-secondary">
          {t.home}
        </a>
      </p>
    </main>
  );
}
