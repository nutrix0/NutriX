// Keeps the client's copy of the API contract in step with the backend.
//
//   node packages/api/scripts/sync-openapi.mjs          copy openapi.json from the backend, regenerate types
//   node packages/api/scripts/sync-openapi.mjs --check  fail if src/schema.d.ts doesn't match openapi.json;
//                                                       warn if the backend's published contract has moved on
//
// The backend copy comes from a sibling checkout of NutriX_Backend if present, else the public GitHub copy.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.resolve(here, '..');
const local = path.resolve(pkg, '../../../NutriX_Backend/docs/openapi.json');
const remote = 'https://raw.githubusercontent.com/nutrix0/NutriX_Backend/main/docs/openapi.json';

async function backendDocument() {
  if (existsSync(local)) return { doc: readFileSync(local, 'utf8'), from: local };
  const res = await fetch(remote);
  if (!res.ok) throw new Error(`GET ${remote} → ${res.status}`);
  return { doc: await res.text(), from: remote };
}

function generate(input, output) {
  execFileSync('npx', ['--no-install', 'openapi-typescript', input, '-o', output], { cwd: pkg, stdio: 'pipe' });
}

if (process.argv.includes('--check')) {
  const dir = mkdtempSync(path.join(tmpdir(), 'nutrix-api-'));
  try {
    const out = path.join(dir, 'schema.d.ts');
    generate(path.join(pkg, 'openapi.json'), out);
    if (readFileSync(out, 'utf8') !== readFileSync(path.join(pkg, 'src/schema.d.ts'), 'utf8')) {
      console.error('src/schema.d.ts is out of date with openapi.json: run `npm run api:sync`.');
      process.exit(1);
    }
    console.log('✓ src/schema.d.ts matches openapi.json');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  try {
    const { doc, from } = await backendDocument();
    const same =
      JSON.stringify(JSON.parse(doc)) ===
      JSON.stringify(JSON.parse(readFileSync(path.join(pkg, 'openapi.json'), 'utf8')));
    if (!same) console.warn(`⚠ The backend contract (${from}) differs from openapi.json: run \`npm run api:sync\`.`);
    else console.log(`✓ openapi.json matches ${from}`);
  } catch (err) {
    console.warn(`⚠ Could not compare with the backend contract: ${err.message}`);
  }
} else {
  const { doc, from } = await backendDocument();
  JSON.parse(doc); // must be valid JSON
  writeFileSync(path.join(pkg, 'openapi.json'), doc);
  generate('openapi.json', 'src/schema.d.ts');
  console.log(`Synced from ${from}`);
}
