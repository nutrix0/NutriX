import type { Metadata } from 'next';
import { AuthLayout } from '@/components/AuthLayout';
import { InviteForm } from '@/components/InviteForm';
import { Notice } from '@/components/PageHead';

export const metadata: Metadata = { title: 'Accept invitation' };

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthLayout>
      {token ? (
        <InviteForm token={token} />
      ) : (
        <div className="auth-card">
          <Notice tone="warning">
            This page opens from the link in your invitation email. Ask the person who invited you to send it again.
          </Notice>
        </div>
      )}
    </AuthLayout>
  );
}
