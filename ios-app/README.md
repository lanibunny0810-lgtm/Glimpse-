# Glimpse as an iPhone app 📱

This folder turns the Glimpse website into a real iPhone app. It does **not** rewrite Glimpse: the app is a
thin shell (made with a tool called Capacitor) that shows the same screens the website shows, plus three
things only a real app can do: iPhone notifications, the iPhone's own Google / Apple sign-in sheet, and an
icon from the App Store.

Steps marked 👤 **need a grown-up** (they involve the paid Apple Developer account, legal agreements or keys).

**Never put secret keys in this repo.** That means the Firebase service-account `.json` (it lives only in
Cloudflare) and the Apple `.p8` notification key from part 2. `GoogleService-Info.plist` is different: it
is the iPhone version of `config.js` and is not secret.

---

## What you need

- A **Mac** with **Xcode 16.3 or newer** (free in the Mac App Store) and **Node.js 20 or newer** (nodejs.org).
- An iPhone and its cable.
- 👤 The Apple Developer account, signed in inside Xcode (Xcode → Settings → Accounts).
- Access to the Firebase console for the `glimpse-69a41` project.

## Part 1: Get the code onto the Mac (once)

Open the Terminal app and run these one at a time:

```bash
git clone https://github.com/lanibunny0810-lgtm/Glimpse-.git
```

```bash
cd Glimpse-/ios-app
```

```bash
npm install
```

## Part 2: Tell Firebase about the iPhone app (once)

Do these in the Firebase console (console.firebase.google.com → **glimpse-69a41**).

1. **Register the iPhone app.** ⚙️ Project settings → *Your apps* → **Add app** → the **iOS** button.
   Bundle ID: `com.dd.glimpse` (must match exactly). Nickname: `Glimpse iPhone`. Click through the rest;
   you can skip the "add the SDK" steps, that is already done.
2. **Download `GoogleService-Info.plist`** from that screen and move it into
   `Glimpse-/ios-app/ios/App/App/` (next to `Info.plist`). Google sign-in is already switched on for the
   website, so the file will contain what the app needs.
3. **Switch on Apple sign-in.** Build → Authentication → Sign-in method → **Add new provider → Apple →
   Enable → Save**. (Nothing else to fill in for an iPhone app.)
4. 👤 **Notifications key.** At developer.apple.com → Account → *Certificates, IDs & Profiles* → **Keys** →
   **+** → tick **Apple Push Notifications service (APNs)** → Continue → Register → **Download** the `.p8`
   file (you can only download it once; keep it somewhere safe, not in this repo). Note the **Key ID**
   shown there and your **Team ID** (top right of the page, under the account name).
   Then in Firebase: ⚙️ Project settings → **Cloud Messaging** → *Apple app configuration* → your iPhone
   app → **APNs Authentication Key → Upload**: choose the `.p8`, type the Key ID and Team ID.

## Part 3: Build the app files

In Terminal, inside `Glimpse-/ios-app`:

```bash
npm run ios
```

This copies the newest Glimpse from `app-source/` into the app and sets up Google sign-in. If it prints a
⚠️ warning about `GoogleService-Info.plist`, go back to part 2, step 2. Then open the project in Xcode:

```bash
npm run open
```

## Part 4: Check Xcode (once)

Most of this is already set in the project: the Firebase file is part of the app, the team is `W2R4T33TGH`
(the same as FinanceTracker), and Push Notifications and Sign in with Apple are switched on. Just check:

1. In the left sidebar click the blue **App** icon at the top, then under *TARGETS* click **App**.
2. 👤 **Signing & Capabilities** tab: *Automatically manage signing* is ticked, **Team** shows the developer
   account, and *Push Notifications* and *Sign in with Apple* are listed. If Xcode shows a red message about
   signing, click **Try Again** or pick the team from the list (the Apple account must be signed in to Xcode).
3. In the sidebar, `GoogleService-Info.plist` should be under the yellow **App** folder in normal (not red)
   text. Red means the file isn't in `ios/App/App/` yet: do part 2, step 2.

## Part 5: Run it on your iPhone

1. Plug the iPhone into the Mac. On the phone tap **Trust**. The first time, the phone also needs
   **Settings → Privacy & Security → Developer Mode → On** (it restarts).
2. At the top of Xcode, click the device name and choose your iPhone.
3. Press the ▶ button. The first build takes several minutes (it downloads Firebase). Glimpse then opens on
   the phone.

**Check these on the phone** (this is the first time the iPhone parts run for real, so please test each):

- [ ] Sign in with email. Sign out. Sign in with Google. Sign out. Sign in with Apple.
- [ ] Your feed shows photos and videos; a voice message plays.
- [ ] Post a photo with the camera, and a video. Record a voice message. (The phone asks for camera and
      microphone permission the first time.)
- [ ] Start a voice call and a video call with a friend.
- [ ] Profile → Notifications → **Turn on notifications**, then **Send me a test notification**. Then close
      the app and have a friend message you.
- [ ] Tap a notification: it should open the right chat or post.

Notifications only work on a real iPhone, not in the Simulator.

## Part 6: TestFlight (share it with friends before the App Store)

1. 👤 At appstoreconnect.apple.com → **Apps → + → New App**: Platform iOS, Name `Glimpse` (if taken, add
   something to it), Bundle ID `com.dd.glimpse`, SKU `glimpse`.
2. In Xcode, at the top choose **Any iOS Device (arm64)** instead of your phone.
3. Menu **Product → Archive**. When the Organizer window opens: **Distribute App → App Store Connect →
   Upload**, and keep clicking Next.
4. After 10 to 30 minutes the build shows up in App Store Connect → your app → **TestFlight**. It may ask
   about encryption: Glimpse only uses the standard encryption built into iOS (HTTPS and calls).
5. 👤 Add testers:
   - **Internal testing** (people added to the developer team, up to 100): works straight away.
   - **External testing** (anyone with a link, up to 10,000): Apple does a short review first.
6. Testers install the **TestFlight** app from the App Store and open your invite.

## Every time Glimpse changes

```bash
git pull
```

```bash
npm install
```

```bash
npm run ios
```

Then in Xcode: target **App → General → Identity**, raise **Build** by one (1, 2, 3…), and Archive again
(part 6, steps 2 to 3). The website updates by itself as before; the iPhone app only changes when you upload
a new build.

## Before the real App Store (not needed for TestFlight)

Apple will reject a social app that is missing these. They are **not built yet**:

- A way to **report** a post or a person (blocking already exists), and a way for the owner to see reports
  and remove things.
- **Delete my account** inside the app (it must remove the profile, posts, media, messages and the sign-in).
- A **privacy policy** page, linked in the app and on the App Store page, and a **support / contact** link.
- 👤 The App Store questions about privacy ("nutrition labels") and age rating.

## If something goes wrong

| What you see | What to do |
|---|---|
| Build fails with "GoogleService-Info.plist" not found | The file isn't in `ios/App/App/` yet. Do part 2, step 2. |
| Google sign-in does nothing or shows an error | Run `npm run ios` again *after* the plist is in place (it copies an ID into `Info.plist`), then build again. |
| Apple sign-in fails | Check part 2 step 3 (Firebase) and that *Sign in with Apple* is listed in part 4. |
| "Turn on notifications" gives an error, or the test says the phone has no code | Check that *Push Notifications* is listed (part 4) and the `.p8` upload (part 2 step 4). Use a real iPhone. |
| Test says "sent" but nothing arrives | The notification worker must be the new version (it is deployed when this branch is merged into `main`). |
| Sign-in says something went wrong, on every method | In Google Cloud console → APIs & Services → Credentials, see whether the Firebase "Browser key" is limited to the website's address. The app's screens don't come from that address, so they would be blocked. Ask Claude before changing it. |
| Xcode says packages can't be resolved | Run `npm install` and `npm run ios` again, then in Xcode: File → Packages → Reset Package Caches. |
| Photos are blank | Tell Claude: the app shows photos with its own code instead of the website's helper (`sw.js`), see "iPhone app" in `app-source/src/adapter.js`. |

## How it fits together (for whoever works on this next)

- `build.mjs` copies `app-source/` (`index.html`, `fb.js`, `config.js`, icons, fonts) into `www/`, leaves out
  `sw.js`, and bundles `native-entry.js` into `www/native.js`, loaded just before `config.js`.
- `native.js` sets `window.GlimpseNative` (the Capacitor plugins). The website never loads it, so there
  `GlimpseNative` is undefined and every `if(N)` / `NATIVE` branch in the app code is skipped.
- iPhone-only behaviour lives in `app-source/src/adapter.js` (search for `if(N)`) and a few `NATIVE` checks
  in `app-source/index.html`. `app-source/tests/e2e21.js` runs those paths in a normal browser with fake plugins.
- Notification codes from the app are saved to `push/{uid}.ios` (the website uses `push/{uid}.tokens`);
  the worker sends the `ios` ones with an `apns` part so the iPhone shows them.
- Capacitor is pinned to version 8 because the Firebase plugins (`@capacitor-firebase/*` 8.x) need it.
- `www/`, `node_modules/` and `ios/App/App/public/` are made by the commands above and are not saved in git.
