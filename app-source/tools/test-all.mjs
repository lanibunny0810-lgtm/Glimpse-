// Runs every end-to-end test against the Firebase emulators, one after another.
// Usage (from app-source): npm run test:all   — or pass names: node tools/test-all.mjs e2e4 e2e14
import { execSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.copyFileSync(path.join(root, 'push-worker.js'), path.join(root, 'tests/wk/worker.mjs'));
const names = process.argv.slice(2).length ? process.argv.slice(2) :
  fs.readdirSync(path.join(root, 'tests')).filter(f => /^e2e\d*\.js$/.test(f)).map(f => f.replace('.js', '')).sort((a, b) => (+a.slice(3) || 1) - (+b.slice(3) || 1));
let bad = 0;
for (const n of names) {
  let out = '';
  try { out = execSync(`firebase emulators:exec --project demo-glimpse "node tests/${n}.js"`, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { out = (e.stdout || '') + (e.stderr || ''); bad++; }
  const lines = out.split('\n').filter(l => /FAIL|ALL PASSED|CRASH|^errors: \[.+/.test(l));
  console.log(n.padEnd(6), lines.join(' | ') || '(no result: see output above)');
}
console.log(bad ? `${bad} test file(s) failed` : 'Everything passed'); process.exit(bad ? 1 : 0);
