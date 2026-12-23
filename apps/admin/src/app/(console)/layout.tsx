import type { ReactNode } from 'react';
import { signOutAction } from '@/actions/session';
import { Sidebar } from '@/components/Sidebar';
import { getMe } from '@/lib/auth/session';
import { visibleNav } from '@/lib/permissions';

/** The signed-in console: the sidebar shows only the sections this person's permissions open. */
export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  return (
    <div className="shell">
      <Sidebar items={visibleNav(me.permissions)} email={me.email} role={me.role} signOut={signOutAction} />
      <main className="main" id="main">
        {children}
      </main>
    </div>
  );
}
