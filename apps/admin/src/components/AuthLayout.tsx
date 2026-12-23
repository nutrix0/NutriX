import type { ReactNode } from 'react';
import { Logo } from './Logo';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page">
      <aside className="auth-aside">
        <div className="brand" style={{ padding: 0 }}>
          <Logo size={34} />
          <span>
            NutriX
            <br />
            <small>Staff dashboard</small>
          </span>
        </div>
        <div>
          <span className="eyebrow" style={{ color: 'var(--inverse-accent)' }}>
            Operations
          </span>
          <h1>Look after the people who use NutriX.</h1>
          <p>
            Support, content, billing and settings in one place. Every change is recorded with who made it and why, and
            personal details stay hidden unless you have a reason to see them.
          </p>
        </div>
        <p className="small" style={{ color: 'var(--on-inverse-muted)' }}>
          Staff only. Sessions end after 30 minutes without activity.
        </p>
      </aside>
      <main className="auth-main" id="main">
        {children}
      </main>
    </div>
  );
}
