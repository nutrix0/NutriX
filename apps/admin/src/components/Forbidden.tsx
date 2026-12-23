import { Notice, PageHead } from './PageHead';

export function Forbidden({ section }: { section: string }) {
  return (
    <>
      <PageHead title={section} />
      <Notice tone="warning">Your role doesn’t include this section. Ask a super admin if you need access.</Notice>
    </>
  );
}
