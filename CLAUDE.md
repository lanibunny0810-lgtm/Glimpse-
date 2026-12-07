# Glimpse: handbook for whoever works on this next

Glimpse is a friends-only photo sharing app (posts, photo dumps, videos, stories, highlights, chats, group chats,
video calls, notifications). It is a Progressive Web App on Firebase (Auth + Firestore, Spark/free plan), hosted on
GitHub Pages, with a small Cloudflare Worker that sends notifications.

- Live site: https://lanibunny0810-lgtm.github.io/Glimpse-/ (GitHub Pages builds from the root of `main`).
- Firebase project: `glimpse-69a41`. Notification worker: https://glimpse-push.lanibunny0810.workers.dev

## Layout

| Where | What |
|---|---|
| repo root | The **live, "flat" site** (icons and fonts next to index.html). Generated, don't edit by hand. |
| `app-source/` | The **real source**. Edit here, then build the root with `npm run flat`. |
| `app-source/index.html` | The whole app UI: one file, plain JS, no framework. Big; search it rather than reading it all. |
| `app-source/src/adapter.js` | Firebase glue (auth, Firestore wrapper, blob storage, notifications). Bundled into `fb.js` with `npm run build`. |
| `app-source/sw.js` | Service worker: offline shell, smooth updates, push display. **Bump `VERSION` on every release.** |
| `app-source/firestore.rules` | Security rules. Publishing them is manual (Firebase console → Firestore → Rules → Publish). |
| `app-source/push-worker.js` | Cloudflare Worker. Root copy + `wrangler.toml` deploy automatically on push to `main` (Workers Builds). |
| `app-source/tests/` | Playwright end-to-end tests against the Firebase emulators (`e2e*.js`), worker unit test (`wk/unit.mjs`). |
| `config.js` | Public Firebase web config + worker URL. Not secret. |

## Everyday workflow

```bash
cd app-source && npm install            # firebase, esbuild, firebase-tools, playwright
npm run build                           # only if src/adapter.js changed → fb.js
# edit index.html / sw.js (bump VERSION in sw.js)
npm run test:worker                     # worker unit test
npm run test:all                        # all e2e tests (needs Java for the Firestore emulator; ~15 min)
npm run flat                            # write the live site into the repo root
```
Then commit both `app-source/` and the root files. The owner approves every push to `main` ("yes, upload"):
put work on a `claude/<topic>` branch first and ask before merging. Pages redeploys in about a minute.

## Things that bite

- **Never commit the Firebase service-account key** (the `.json` from Project settings → Service accounts).
  It lives only in Cloudflare as the secret `FIREBASE_SERVICE_ACCOUNT` (worker Settings → Variables and Secrets,
  *not* the Build variables). `wrangler.toml` has `keep_vars = true` so deploys don't wipe dashboard settings.
- The worker's GET `/` says exactly what is wrong with its secret. The app's Profile → Notifications card has a
  "Send me a test notification" button that checks phone permission → worker → secret → token → Google.
- New Firestore collections need rules; the owner pastes `firestore.rules` into the console by hand (on a phone,
  "Request Desktop Website" is needed to see the rules editor). Tell them when rules change.
- The app script is not global; in tests, drive it through the DOM or `window.claude.use('db')`.
- UI text is English in the code; `TRD` (a dictionary keyed by exact English strings) + `TRP` (regex patterns)
  translate it at runtime for es/fr/pt/de/ja/zh. New UI strings need entries there. People's own words
  (`.cap`, `.bub`, `.ucm`, `.bio`, names) are never translated.
- Smooth updates: when a new service worker takes over, the app waits until it's safe (`safeToReload()`), saves
  the screen (`saveSpot`) and reloads; nobody gets logged out.
- Storage is Firestore only (no Firebase Storage on Spark): photos/videos/voice notes are chunked into `blobs/`.

## Data model (Firestore)

- `people/{uid}`: profile + posts, stories, highlights, comments, likes, following, approved, blocked, pinned (≤3), groups, theme…
- `dms/{from}/to/{to}`, `gmsg/{from}/g/{owner~group}`: messages. `blobs/{id}/c/{n}`: media chunks.
- `stv/{owner}/v/{viewer}`, `pv/{owner}/v/{viewer}`: who viewed stories / posts (private to the owner).
- `rposts/{owner}/to/{viewer}`: posts shared with chosen people only (one copy per viewer).
- `push/{uid}`: notification tokens.
- `people/{uid}.board`: About Me board `{i:[interest ids ≤12], f:{song,show,artist,food,game,colour}, bg, hide}`.
  Matching is done on the phone (`match()`: shared interests as a Dice score + 10 per identical favourite); a board
  is only shown/matched where the profile itself can be seen (`canSee`), and `hide` keeps someone out of matches.
- `people/{uid}.streak[o] = [firstDay, lastDay]`: the run of local day numbers you messaged friend `o` (bumped in
  `sendMsg`/`sendDirect`). The shared 🔥 streak is the overlap of both people's runs, alive while both ends are today
  or yesterday (`streakOf()`); shown from 2 days, ⏳ when someone hasn't messaged today, milestone toasts at 3/7/10/30….
  `people/{uid}.stbest[o]`: longest streak with each friend (updated when you send). Profile → 🔥 Streak leaderboard
  (`streakBoard()`) is shown only to the owner.
  Streak badges (`SBADGES`: 3, 7, 14, 30, 50, 100, 200, 365 days) come from your best streak (`bestStreak()`); the top
  one shows on your profile for everyone, the full shelf only in your own leaderboard card.
- `rtc/{callee}/from/{caller}`: call ringing/setup (offer/answer SDP, extra ICE candidates as JSON strings, `st` =
  ring | ok | no | busy | end). Each side writes its own doc; both listen to `rtc/{me}/from`.

## Calls

- 1:1 voice and video calls are built in (WebRTC, code under "calls: 1:1 voice and video" in index.html). Group
  calls still send a Jitsi call link. If the `rtc` rules aren't published yet, a 1:1 call falls back to a link too.
- The worker sends the "📹 Incoming video call" notification (`type:'call'`, only while a fresh ring exists) and
  serves `POST /turn`: relay servers for networks that block direct connections. That needs two optional worker
  secrets, `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` (Cloudflare dashboard → Realtime → TURN Server → create key).
  Without them calls use Google's free STUN only, which works on most Wi-Fi but can fail on some mobile networks.
- In a native (Capacitor) app, ringing while the app is closed would need CallKit/VoIP push; not done.

## Turning it into a real iPhone app (notes for that project)

- Easiest path: wrap the existing web app with **Capacitor** (keeps this code). Needs a **Mac with Xcode** to build,
  and an **Apple Developer Program** membership (US$99/year; the account holder must be an adult) to put it on the
  App Store or TestFlight. A cloud Claude session can write the code but can't run Xcode or sign the app.
- Things that change inside a native wrapper:
  - **Notifications:** web push + service worker don't run in Capacitor's WKWebView. Use native push
    (e.g. `@capacitor-firebase/messaging` with an APNs key uploaded to Firebase); the worker already sends via FCM
    by token, so it can stay — the app just saves the native FCM token to `push/{uid}` instead.
  - **Offline/updates:** `sw.js` won't run; the app files ship inside the app bundle. Remove or skip the
    update banner when running natively.
  - **Google sign-in:** popups don't work in the webview; use `@capacitor-firebase/authentication` (email sign-in works as is).
  - **Camera, mic, photo library:** add the usage descriptions to `Info.plist`.
- Apple's review rules for social apps: ways to **report** and **block** users (block exists), a way to **delete
  your account**, and a privacy policy. Plan those before submitting.
