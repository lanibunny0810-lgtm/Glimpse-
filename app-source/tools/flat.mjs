// Builds the live site at the repo root (GitHub Pages serves the root of the main branch).
// The live site is "flat": icons and fonts sit next to index.html instead of in folders.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(src, '..');
const flat = s => s.replace(/icons\//g, '').replace(/url\(fonts\//g, 'url(');
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest']) fs.writeFileSync(path.join(out, f), flat(fs.readFileSync(path.join(src, f), 'utf8')));
for (const f of ['fb.js', 'push-worker.js', 'config.js', 'privacy.html']) fs.copyFileSync(path.join(src, f), path.join(out, f));
for (const d of ['icons', 'fonts']) for (const f of fs.readdirSync(path.join(src, d))) fs.copyFileSync(path.join(src, d, f), path.join(out, f));
// Game Night (the games app) keeps its own folder: games/ is copied as it is
fs.cpSync(path.join(src, 'games'), path.join(out, 'games'), { recursive: true });
console.log('Flat site written to', out);
