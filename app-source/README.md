# Glimpse: your own standalone app 🌸

This folder is the whole Glimpse app. It runs on its own: friends sign up with an email (or Google) and don't need Claude.

**What you get**
- Sign up with email and password, or with Google
- Posts, photo dumps with music, videos, stickers, filters, private or public profiles, follow requests
- **Live camera with filters**: you can see the filter while you film or take a photo
- **Real voice messages**: tap the mic, talk, tap Send
- Direct messages, group chats, video-call cards
- An app icon on your home screen. It opens full screen like a normal app.
- **Works offline**: you can post photos, photo dumps, videos and messages with no internet. They're saved on your phone, even if you close the app, and sent automatically when you're back online.

It's **free**. It uses Google's Firebase on the free "Spark" plan, so you don't need a credit card.

Setup takes about 20 minutes. You'll need a Google account and a computer (a phone works too, but it's fiddlier). **If you're under 18, do this with a parent or another grown-up.**

---

## Step 1: Make a Firebase project

1. Go to **console.firebase.google.com** and sign in with Google.
2. Click **Create a project**. Name it something like `glimpse-yourname`. You can switch Google Analytics **off**.
3. When it's ready, click **Continue**.

## Step 2: Turn on sign-in

1. In the left menu, go to **Build → Authentication → Get started**.
2. Under **Sign-in method**, turn on **Email/Password** and click Save.
3. Turn on **Google** too: pick your email as the support email, then click Save.

## Step 3: Turn on the database

1. In the left menu, go to **Build → Firestore Database → Create database**.
2. Pick a location near you and click Next.
3. Choose **Start in production mode** and click Create.
4. Open the **Rules** tab. Delete everything there, paste in the whole contents of the **`firestore.rules`** file from this folder, and click **Publish**.

## Step 4: Connect the app to your project

1. Click the ⚙️ gear (top left), then **Project settings**.
2. Scroll down to **Your apps** and click the **`</>`** (Web) button.
3. Give it a nickname (`Glimpse`), leave Hosting unticked and click **Register app**.
4. You'll see some code with `const firebaseConfig = { apiKey: "...", ... }`.
5. Open **`config.js`** in this folder and replace the placeholder values with yours. Copy each value between its quote marks: `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` and `appId`.

These values aren't secret. They're meant to be in the app, and the rules from Step 3 are what keep everyone's stuff safe.

## Step 5: Put it online (pick one)

### Option A: GitHub Pages (no coding tools, works in a browser)
1. Make a free account at **github.com**.
2. Click **+ → New repository**. Name it `glimpse`, set it to **Public** and click Create.
3. Click **uploading an existing file**. Drag in **everything inside this folder** (the files *and* the `icons` and `fonts` folders), then click **Commit changes**.
4. Go to **Settings → Pages**. Under "Branch", pick **main** and **/(root)**, then click Save.
5. After a minute your app is live at **`https://YOUR-GITHUB-NAME.github.io/glimpse/`**.
6. Back in Firebase, go to **Authentication → Settings → Authorized domains → Add domain**. Add `YOUR-GITHUB-NAME.github.io` so sign-in works there.

### Option B: Firebase Hosting (needs a computer with Node.js)
```
npm install -g firebase-tools
firebase login
firebase use --add          # pick your project
firebase deploy             # uploads the app and the security rules
```
Your app is then live at `https://YOUR-PROJECT.web.app`.

## Step 6: Install it and invite friends

- Open your app link and make your account.
- **iPhone:** in Safari, tap **Share → Add to Home Screen**.
- **Android:** in Chrome, tap **Install app** (or ⋮ → **Add to Home screen**). The Profile page also has an **Install Glimpse** button when your phone supports it.
- On the **Friends** page, tap **Share invite link** to send your friends the link.

---

## Make it friends-only (recommended)

Right now, anyone who finds your link can sign up. To allow only people you choose:

1. Go to Firebase, then **Firestore Database → Data → + Start collection**.
2. For the collection ID, type `config`. For the document ID, type `access`.
3. Add a field: name `emails`, type **array**. Add each person's email as a **string**, in all lower case, **including your own**.
4. Click Save.

From then on, only those emails can use your Glimpse. People who signed up with a password get an email asking them to confirm their address first. People who use Google sign-in are already confirmed. To add a friend later, add their email to that list.

## Good to know

- **Free limits:** the free plan stores about 1 GB in total, which is a few thousand photos or a few hundred short videos. It also allows tens of thousands of views a day. That's plenty for a group of friends. If you run out, delete old videos first, because they use the most space.
- **Private accounts:** a private account hides your posts inside the app from people you haven't approved. Messages are protected more strongly: the database itself only lets the people in a chat read it.
- **Video calls** open on Jitsi Meet, which is free and needs no account.
- **Music:** the built-in tunes are made by the app itself. You can also use a song file you own. Spotify and Apple Music songs are copy-protected, so they can't be added.

## Notifications (optional, free)

Glimpse can notify you about messages, group messages, follows, likes and comments, even when the app is closed. A small free "sender" on Cloudflare does the sending.

1. **Update the rules:** paste the newest `firestore.rules` into Firestore → Rules → Publish. It has a new `push` section.
2. **Get the secret key:** in Firebase, go to ⚙️ → Project settings → **Service accounts** → **Generate new private key**. A `.json` file downloads. **This key is secret.** Never post it, upload it to GitHub, or send it to anyone.
3. **Make the sender:** at **dash.cloudflare.com** (free account), go to **Workers & Pages** → **Create** → **Start with Hello World**. Name it `glimpse-push` and click **Deploy**.
4. Click **Edit code**, delete everything, paste in all of **`push-worker.js`**, and click **Deploy**.
5. Go back to the worker → **Settings** → **Variables and Secrets** → **Add**. Pick type **Secret**, name it `FIREBASE_SERVICE_ACCOUNT`, paste the **whole contents** of the `.json` file as the value, and click **Deploy**.
6. Open the worker's link (like `https://glimpse-push.NAME.workers.dev`). It should say *"Glimpse notifications are running"*.
7. Put that link in `config.js` as `window.GLIMPSE_PUSH_URL = "https://glimpse-push.NAME.workers.dev";` and upload it again.
8. In Glimpse, go to **Profile** → **Turn on notifications**. On iPhone, open Glimpse from the Home Screen icon first (this needs iOS 16.4 or newer).

## Updating Glimpse

Upload the new files to GitHub over the old ones. Nobody gets signed out and nothing is lost, because accounts, posts and messages live in Firebase.

- Open apps notice the update on their own: when someone comes back to the app, or within 30 minutes.
- The update finishes at a moment when nothing would be lost, then puts them back on the same screen and scroll spot.
- If they're in the middle of something (typing, recording, posting), it waits and shows a small "Glimpse has an update" bar. They can tap it to update right away.
- **Coders:** when you change anything, also raise the `VERSION` number at the top of `sw.js`. That's how phones notice there's an update.

## Want it in the App Store / Google Play later?

Glimpse is already an installable app (a "PWA"). To list it in the stores:
- **Google Play:** go to **pwabuilder.com**, enter your app's link and download the Android package. Uploading needs a Google Play developer account, which is a one-time $25.
- **Apple App Store:** PWABuilder can also make an iOS project. It needs a Mac with Xcode and an Apple Developer account ($99 a year), and Apple reviews every app.

## What's in this folder

| File | What it does |
|---|---|
| `index.html` | The whole app |
| `config.js` | **Your** Firebase settings (Step 4) |
| `fb.js` | Connects the app to Firebase (sign-in and database). Don't edit it. |
| `sw.js` | Makes the app installable and work offline, and loads photos and videos |
| `manifest.webmanifest`, `icons/` | App name and cherry-blossom icons for your home screen |
| `fonts/` | The handwriting fonts |
| `firestore.rules` | Security rules (Step 3) |
| `push-worker.js` | The notification sender, for Cloudflare (see Notifications) |
| `firebase.json` | Only used for Option B |
| `src/adapter.js` | The readable source of `fb.js`, for coders (`npx esbuild src/adapter.js --bundle --minify --format=iife --outfile=fb.js` after `npm i firebase esbuild`) |
