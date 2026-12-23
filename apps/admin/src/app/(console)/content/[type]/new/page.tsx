import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContentEditor } from '@/components/content/ContentEditor';
import { Forbidden } from '@/components/Forbidden';
import { PageHead } from '@/components/PageHead';
import { getMe } from '@/lib/auth/session';
import { isContentType, NEW_ITEM, TYPE_LABEL } from '@/lib/content-spec';
import { can } from '@/lib/permissions';

export const metadata: Metadata = { title: 'New item' };

export default async function NewContent({ params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  if (!isContentType(type)) notFound();
  const me = await getMe();
  if (!can(me.permissions, 'content:write')) return <Forbidden section="Content" />;
  const label = TYPE_LABEL[type];
  return (
    <>
      <PageHead
        crumbs={[
          { href: '/content', label: 'Content' },
          { href: `/content/${type}`, label: label.many },
        ]}
        title={`New ${label.one.toLowerCase()}`}
        lede="This creates a draft. It goes live only after you submit it and someone else approves it."
      />
      <ContentEditor
        type={type}
        itemKey={null}
        initial={structuredClone(NEW_ITEM[type])}
        etag={null}
        validation={null}
        mode="create"
      />
    </>
  );
}
