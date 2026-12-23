import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { uniqueEmail } from './ids';
import { stack } from './stack';

export type StaffRole = 'super_admin' | 'admin' | 'content_manager' | 'support' | 'analyst';

/** Creates a staff account with the backend's bootstrap script; returns its temporary password. */
export function createStaff(who: string, role: StaffRole) {
  const email = uniqueEmail(who);
  const dir = mkdtempSync(path.join(tmpdir(), 'nutrix-e2e-staff-'));
  const out = path.join(dir, 'staff.json');
  try {
    const { backendDir, backendEnv } = stack();
    execFileSync(
      path.join(backendDir, 'node_modules', '.bin', 'tsx'),
      ['scripts/admin-create.ts', '--email', email, '--role', role, '--dob', '1990-01-01', '--out', out],
      { cwd: backendDir, env: backendEnv, stdio: 'pipe' },
    );
    const { temporaryPassword } = JSON.parse(readFileSync(out, 'utf8')) as { temporaryPassword: string };
    return { email, role, temporaryPassword };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
