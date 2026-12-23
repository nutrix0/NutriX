import type { Metadata } from 'next';
import { CampaignForm } from '@/components/CampaignForm';
import { Forbidden } from '@/components/Forbidden';
import { PageHead } from '@/components/PageHead';
import { getMe } from '@/lib/auth/session';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'New campaign' };

export default async function NewCampaign() {
  const me = await getMe();
  if (!can(me.permissions, 'users:write')) return <Forbidden section="Campaigns" />;
  return (
    <>
      <PageHead
        crumbs={[{ href: '/campaigns', label: 'Campaigns' }]}
        title="New campaign"
        lede="Saved as a draft. Nothing is sent until you schedule it."
      />
      <CampaignForm />
    </>
  );
}
