'use client';

import { Notice } from '@/components/PageHead';

/** Any failure loading a page: the API is down, or the role doesn't allow this section. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const forbidden = /403|forbidden/i.test(error.message);
  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <h1>{forbidden ? 'Not available for your role' : 'This page couldn’t load'}</h1>
      <Notice tone={forbidden ? 'warning' : 'danger'}>
        {forbidden
          ? 'Your role doesn’t include this section. Ask a super admin if you need it.'
          : 'The NutriX API didn’t answer as expected. Check that it’s running, then try again.'}
        {error.digest ? <span className="muted small"> (ref {error.digest})</span> : null}
      </Notice>
      <div>
        <button type="button" className="btn" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}
