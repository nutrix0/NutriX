import type { Metadata } from 'next';
import { Notice } from '@/components/PageHead';
import { AuthLayout } from '@/components/AuthLayout';
import { SignInFlow } from '@/components/SignInFlow';
import { safeNext } from '@/lib/auth/cookies';

export const metadata: Metadata = { title: 'Sign in' };

const REASONS: Record<string, string> = {
  expired: 'Your admin session ended (30 minutes without activity, or 8 hours since sign-in). Sign in again.',
  mfa: 'This page needs a staff sign-in with your authenticator code.',
  signed_out: 'You were signed out. Sign in again to continue.',
  signed_out_self: 'You’re signed out.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const { next, reason } = await searchParams;
  return (
    <AuthLayout>
      <div className="stack" style={{ width: 'min(400px, 100%)' }}>
        {reason && REASONS[reason] ? (
          <Notice tone={reason === 'signed_out_self' ? 'success' : 'warning'}>{REASONS[reason]}</Notice>
        ) : null}
        <SignInFlow next={safeNext(next, '')} />
      </div>
    </AuthLayout>
  );
}
