// Copies the web app from ../app-source into www/ (what the iPhone app shows) and adds native.js.
// Run with `npm run ios`, which then runs `npx cap sync ios` to put www/ into the Xcode project.
// If you changed app-source/src/adapter.js, run `npm run build` in app-source first so fb.js is fresh.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { build } from 'esbuild';
const here = path.dirname(fileURLToPath(import.meta.url)), src = path.join(here, '..', 'app-source'), out = path.join(here, 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
// The website's service worker (sw.js) is left out on purpose: it can't run inside an iPhone app.
for (const f of ['fb.js', 'config.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(src, f), path.join(out, f));
for (const d of ['icons', 'fonts']) fs.cpSync(path.join(src, d), path.join(out, d), { recursive: true });
const tag = '<script src="config.js"></script>';
const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
if (html.split(tag).length !== 2) throw new Error('Could not find exactly one ' + tag + ' in app-source/index.html');
fs.writeFileSync(path.join(out, 'index.html'), html.replace(tag, '<script src="native.js"></script>\n' + tag));
// The plugins' website versions (which use the Firebase web SDK) are never used on iPhone, so Firebase isn't bundled here.
await build({ entryPoints: [path.join(here, 'native-entry.js')], bundle: true, minify: true, format: 'iife', target: 'es2020',
  outfile: path.join(out, 'native.js'), external: ['firebase', 'firebase/*'], logLevel: 'warning' });
console.log('iPhone web files written to', out);

// Google sign-in needs the app's "reversed client ID" as a URL type in Info.plist. It comes from
// GoogleService-Info.plist (downloaded from Firebase; see README.md, it isn't secret), so fill it in here.
const appDir = path.join(here, 'ios', 'App', 'App'), gsi = path.join(appDir, 'GoogleService-Info.plist'), info = path.join(appDir, 'Info.plist');
if (!fs.existsSync(gsi)) console.warn('\n⚠️  ios/App/App/GoogleService-Info.plist is missing. The app will close as soon as it opens until you add it (README.md, part 2).\n');
else {
  const m = /<key>REVERSED_CLIENT_ID<\/key>\s*<string>([^<]+)<\/string>/.exec(fs.readFileSync(gsi, 'utf8'));
  const plist = fs.readFileSync(info, 'utf8');
  if (!m) console.warn('\n⚠️  GoogleService-Info.plist has no REVERSED_CLIENT_ID. Turn on Google sign-in in Firebase, download the file again and replace it.\n');
  else if (plist.includes('REVERSED_CLIENT_ID_FROM_GOOGLESERVICE_INFO')) {
    fs.writeFileSync(info, plist.replace('REVERSED_CLIENT_ID_FROM_GOOGLESERVICE_INFO', m[1]));
    console.log('Google sign-in URL type set in Info.plist');
  }
}
