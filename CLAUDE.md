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
| `app-source/games/` | **Game Night**, the games app (live at `/Glimpse-/games/`). Own one-file app, copied as-is to root `games/` by `npm run flat`. |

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
- `rposts/{owner}/to/{viewer}`: posts shared with chosen people only (one copy per viewer, field `p`) and Close Friends
  stories (`s`, only in the copies of people on your list). Your own copy `rposts/{me}/to/{me}` is your private
  settings doc (only you can read it): `p` with audiences, `s`, `cl` (Close Friends list), `sv` (saved posts as
  "owner|postId"), `dr` (drafts: finished photo + caption). Always write it through `writeSelf(patch)`, which
  rewrites your doc and the copies for everyone affected.
- `push/{uid}`: notification tokens.
- `albums/{id}` {o owner, n name, m members (owner included), ph:[{id,img,u,t}], t}: shared albums (code under "shared albums",
  Profile → 📚 Shared albums). Read with `DB.whereHas('albums','m',uid)` (adapter: array-contains query). Members add photos
  with `push` (arrayUnion); only the owner changes members (anyone may remove just themselves) or deletes. Needs the albums rules.
- `people/{uid}.cd`: countdowns `[{n, d:'YYYY-MM-DD', e emoji from CDE, y yearly}]` (≤6, `cdCard()` on the profile).
  "On this day" (`otdCard()`) is worked out on the phone from your own posts; hidden for the day via localStorage `glimpse-otd`.
  Small profile forms (`#cdf`, `#albf`) keep their typed values across redraws (`keepForms()`).
- Messages `{id,text,k,a,d,w,c,t}` plus optional `p` (photo blob), `r` ({id,s,u}: the message being replied to) and
  `gc` ({id,k}: group call card). New fields must be added in `cleanMsgs`. Reactions are `rx:{msgId: emoji}` on your
  own side of the chat (`dms/{me}/to/{them}`, `gmsg/{me}/g/{key}`); keep `rx` (and `gcall`) when you `.set()` those docs.
- Truth or dare (🎲 in any chat header, code under "truth or dare (in chats)"): the game is only messages with a `td`
  field, so it needs no rules. `{s:'turn',to,l,p?}` asks `to` (p = how the sender's own turn ended: ok/out),
  `{s:'card',k:'t'|'d',x,n,l}` is the prompt they drew, `{s:'end',l}` shows scores. `l` = heat 0–2. Only the newest
  `td` message in a chat has buttons. Prompts live in `TOD` (`*` = another player's first name); a `text` fallback is
  stored too so older app versions still show something.
- More chat games (same 🎲 sheet, code under "more chat games"): messages with a `gm` field. `{t:'wy',id,q,o?}` is
  would you rather (`q` = index in `WYQ`; the message without `o` asks, each answer is a message with `o` 0/1; you only
  see who picked what after you pick). `{t:'xo',id,i?}` is tic-tac-toe (no `i` = start; its sender is ✕ and moves
  first; the first other person to move is ◯). Only the newest message of each game id is drawn (`gmShown()`), so
  the card stays at the bottom. Game cards get the scrapbook look via `.bub.gamem`.
- `people/{uid}.gstreak[o]`: game streak (🎲N next to 🔥), same shape and rules as `streak`, bumped by `gsBump()` when you
  send any game message in a 1:1 chat. `people/{uid}.dq = {d, a}`: today's answer to the daily question (`DQ[dayNo() %
  DQ.length]`, card at the top of the feed); friends' answers show only after you answer.
- Stories can carry `poll` {q, o:[a,b]} or `ask` {q}. Votes go in `stv/{owner}/v/{viewer}.vote[storyId]` (only the owner
  sees results; `recordView` uses merge so votes survive). Answers to a question arrive as a chat message.
- `reports/{id}`: reports from users; only the owner (`admin/owner.uid`, claimed once via the `?owner=1` link →
  Profile → "Make me the owner") can read them. The worker pushes "🚩 New report" to the owner.
- `people/{uid}.since[o]`: when you and `o` became friends (filled by `sinceSync()`; the earlier of both dates wins).
  Feed cards at 1 month, 6 months and every year. `banner`, `song` (a built-in tune id), `nf` (name font key in
  `NFONTS`), `tz` (getTimezoneOffset, for streak reminders) and `strem` (false = no streak reminders).
- Posts can carry `poll` {q, o:[2 options]} (votes in each voter's `people/{uid}.pvote` {postId: 0|1}, results after you vote,
  `postPollHTML`) and `co` (a collaborator's uid; it shows on their profile once they accept: `people/{uid}.coa`/`cod` hold
  accepted/declined "owner|postId", feed invite cards from `coInvites()`, profile grid from `profPosts()`). Comments can carry
  `r` = "uid~t" of the comment they reply to; liked comments are keys in `people/{uid}.clk`.
- Feed search (`#psf`) filters posts by caption, name, handle, filter and poll question. Glimpse Wrapped (`wrapCard`/`openWrap`,
  December and Jan 1–15) is worked out on the phone from your own posts. Photo booth (`openBooth`, Create screen) takes 4 shots
  and feeds a 2×2 picture into the normal post editor. Plans in chats are `gm` messages `{t:'pl',id,n,d:'YYYY-MM-DDTHH:MM',w}`
  with RSVPs `{t:'pl',id,a:'y'|'m'|'n'}` (`planHTML`). Test: `tests/e2e33.js`.
- Round 4 (code just before `function chats(){`, test `tests/e2e35.js`): posts can carry `pr` (day number of the daily photo prompt
  `PRM[dayNo()%len]`; friends' answers stay hidden until you answer, `promptCard()`), `alt` (photo description) and `at` (scheduled time:
  hidden from others until then; stories too). `people/{uid}`: `prx` {postId: emoji} emoji reactions on posts (`PRX`), `bd` birthday
  'MM-DD' (feed card `bdCards()`, the card is a DM with `bc:1`), `cw` chat wallpapers {chatKey: id in `WALLS`}, `pch` pinned chats (≤3),
  `vos` {sender: [message ids seen]} for view-once messages (`vo:1`; the sender's phone unsends them after they're seen). Messages also
  keep `e:1` (edited). Chat ⋯ bar (`#chbar`; `#cbar` is the call screen): search in the chat, wallpaper, pin, view once.
- Round 5 (code just before "/* swipe a message to the right to reply */", tests `tests/e2e37.js` posts, `tests/e2e38.js` recap + mute):
  your private settings doc `rposts/{me}/to/{me}` also keeps `mu` (muted chat keys: friend uid or group key; the worker skips
  them) and `ar` (archived posts, full post objects, taken out of `people/{uid}.posts`; `archivePost`/`unarchivePost`).
  Captions and comments are drawn by `richText()`: `@handle` becomes a link (`.mtn[data-user]`); tagging = an @handle in the
  caption (`tagPicker`, "Tagged" grid on profiles from `taggedOf`), worker types `tag`/`mention` check the text really has the
  @handle. `people/{uid}.qh = [from, to]` local hours (quiet hours: the worker sends nothing then, except test pushes) and
  `wrec` (false = no Sunday 6 pm weekly recap push). Recap (`openRecap`, Profile → 📊 My week, feed card Sun/Mon) is worked
  out on the phone from your own posts, likes, comments and friends.
- Round 6 (code under "round 6", just before "/* swipe a message to the right to reply */", tests `tests/e2e39.js` create
  tools + challenge + throwback, `tests/e2e40.js` forward, nicknames, status, break, download): Create screen has 🧩 Collage
  (`openCollage`, layouts `COLL` per photo count), 🤳 Front + back (`openDual`: back camera, then a selfie inset) and 🔁 Loop
  video (`openLoop`: ~1.5 s of frames played forward/back 3× through MediaRecorder → `loadVideo`); all hand the result to the
  normal editor (`toEditor` → `setSrc`). Weekly photo challenge: `WCHL[wkNo()%len]` (weeks start Monday), posts carry `wc` = week
  number (`postWc`, `wchCard()`; hidden for the week via localStorage `glimpse-wch`). Messages can carry `fw:1` (forwarded,
  `openFwd`; photos are re-uploaded so unsending the original doesn't break the copy). Nicknames live in your private settings
  doc as `nn` {uid: name} (`dname(o)`). `people/{uid}.sts = {x, t}` status bubble (24 h, `stsOf`). Take a break reminders are
  local only (localStorage `glimpse-brk` minutes, usage in `glimpse-use`). 📦 Download my data builds one HTML file with photos
  inlined (`downloadData`). ⏪ Throwback (own posts older than a day, and the On this day card) draws an "N ago" label (`throwback`).
- Round 7 (code under "round 7", tests `tests/e2e41.js` draw/adjust/text size/app lock, `tests/e2e42.js` chat bits): the photo
  editor has Adjust (`adjTray`; `ADJ` is applied to the untouched photo `srcRaw` by `applyAdj`, giving `src`) and Draw (`drawTray`;
  strokes `drw` in 600×600 space on `#drw`, burned in by `addDrawing` in `share()`). Pinned messages: `people/{uid}.mpin =
  {chatKey: {id, t}}` (ids only; newest pin by anyone in the chat wins, `id:''` = unpinned; `#pinbar`, `drawPin`). Polls and shared
  lists are gm messages `po` {q, o} / {v} and `ls` {n} / {a:add,x} / {a:tick,i,v} / {a:del,i} (`pollCHTML`, `listState`). Send later:
  queue `sl` [{id, to:'dm:uid'|'g:key', text, at}] in your private settings doc, sent by your own phone (`slTick`, every 20 s while
  open). Best friends 💛 (`bestFriends()`): local message counts (localStorage `glimpse-mc`) + streak + recent chats, top 3, only
  you see it. Group story: group messages with `gs` {p, c}, live 24 h (`gsItems`, viewer `openGsv`); `people/{uid}.gst` {groupKey: t}
  makes the feed ring (`gsRings`). Text size = zoom on `#main` (localStorage `glimpse-ts`). App lock: localStorage `glimpse-lock`
  {s salt, h sha-256 of the code}; asks on open and after 1 minute away; signing out clears it. `keepForms()` also keeps the About Me
  board editor (`#bf`) picks across redraws.
- Round 8 (code just before `function chats(){`, helpers used by `clean()` just before it; test `tests/e2e43.js`): `people/{uid}.mood`
  {e emoji in `MOODS`, x words, t} shown for 24 h (`moodTag`), `stk` [{id,img}] own stickers cut out with the sticker maker (`skOpen`,
  PNG in `blobs/`; sent as a photo message with `sk:1`, never freed by `freeMsg`), posts `pl` {n place, la, lo rounded to 0.01} with the
  🗺️ photo map (`openMap`, OpenStreetMap tiles), stories `cs` = group key for group stories (`csList`, `openCS`, ring `data-csring`),
  voice replies to stories (`stVoice` → `sendVoice` → `sendDirect`), memories slideshow (`openMem`, month of your posts + your song).
  Friend lists live in your private settings doc as `fl` [{n, m:[uids]}] (≤10; `writeSelf`/`gotSelf` keep it), picked in `audPicker`.
- Round 9 (code under "shared places map", just before "/* memories slideshow"; `SPC`/`okSpot` just before `clean()`; test `tests/e2e45.js`):
  Friends' places map (`spOpen`, modal `#spm`, feed card `spCard()`, profile button `spBtn`). `people/{uid}.spots` [{id, n, la, lo
  (5 decimals), c kind in `SPC`, x tip, r 0–5 stars, t}] (≤60), `people/{uid}.spw` ["owner|id"] want-to-go saves (≤100); everyone
  whose profile you can see (`canSee`) shows on your map. Pan/pinch/zoom map built on OSM tiles (`spDraw` tiles, `spPins` pins,
  `spBind` pointer events); adding = move the map under the 📍 crosshair, or Nominatim search (`spFind`, button only, ≤1/s), or
  geolocation on tap. "New" count from localStorage `glimpse-spseen`. `render()` calls `spSync()` while the map is open.
  `window.glimpseMap()` is a read-only peek for tests.
  The map is also a bottom tab (`data-go="map"`, 6 tabs): it opens the same `#spm` modal with class `sptab` (full screen between the header
  and the tabs; `<html class="maptab">` lifts the tabs above it). `tabMark()` sets the current tab and the new-places dot `#mdot`;
  `go()` and the other tabs close the map. Opening tab can be 'map'. Test: `tests/e2e48.js`.
- Round 10 (code under "round 9" just before "/* memories slideshow"; helpers used by `clean()` just before it; test `tests/e2e46.js`,
  worker unit test covers the new types): place comments `people/{uid}.spcm` [{id, k "owner|spotId", x, t}] (shown in `spInfo` via
  `spComments`), "📅 Let's go" (`spPlan` picker → chat → 🎲 sheet plan form filled in). Worker types `spot` (new place → friends who
  follow back, `people/{uid}.spn` false = off), `spwant`, `spcm`, `qb`; push links `places:owner|id` and `qbox`. Time capsules
  {id, x, p, op 'YYYY-MM-DD', t}: with friends in `people/{uid}.tc`, just me in the private settings doc `tc` (`tcCard`, feed card
  `tcFeed`, seen in localStorage `glimpse-tcseen`); locked ones are only hidden by the app. Secret Santa: group gm `ss` {b, d} start /
  {j, w} join / {dr, a:{uid: code}} draw (`ssState`, `ssHTML`; the code is just obfuscated with `ssEnc`, so it's "hidden in the app",
  not secret). Glimpse time: `momHour(dayNo())` 10 am–8 pm (same formula in the worker, cron pushes at that local hour unless
  `people/{uid}.mom` is false); posts carry `mo` day number (+ `ml` late), friends' `mo` posts for today are hidden until you post yours.
  Bucket list `people/{uid}.bk` [{id, x, t, d done, p}] + "me too" `bkm` ["owner|id"]; journal `jr` [{d, m, x, p, t}] in the private
  settings doc (one per day); playlist `people/{uid}.pls` [{s, a}] (search links only); question box: questions you send in
  `people/{uid}.qb` [{id, to, x, t}], handled ones in `qbd` ["asker|id"]; answering draws a story card (`qbStory`).
  `window.glimpseR9()` is a read-only peek for tests.
- Round 11 (code under "round 11" just before "/* memories slideshow"; look constants + `okLook` just before `clean()`; test
  `tests/e2e47.js`): 🎬 Clips (`openClips`, modal `#clm`, scroll-snap, IntersectionObserver autoplay, muted until 🔊), 📺 watch page
  (`openWatch`, `#wpm`; title = first caption line `vTitle`, description = the rest, "Up next"), 🧭 Explore (`openExplore`, `#exm`;
  topics `TOPICS` are keyword regexes on captions; ranking = likes/comments/recency). Channels: `people/{uid}.subs` [uids]
  (`subBtn`, `chanRow`); worker type `vid` (new public video → subscribers, link `watch:owner|pid`). Watch later `wl` ["owner|pid"]
  in the private settings doc. Looks: `people/{uid}.look` {c custom colours {m, bg, acc, sun, ink} (used when `theme === 'custom'`),
  f font (`FONTS`), s corners (`SHAPES`), b bubbles (`BUBS`), p pattern (`PATS`), v vibe (`VIBES` presets), snd new-message sound
  (`SNDS`, made with WebAudio in `playSnd`, `sndCheck` on unread going up), h {o order, x hidden, t opening tab} for the Home cards
  (`HOMEK`/`HOMEF`, `homeCards()`), bc {chatKey: colour}}. `lookApply()` runs after `pill()` in every render and sets
  `<html data-font/shape/bub/pat>` + CSS variables; also cached in localStorage `glimpse-look` for the first paint. The helper is
  `LOOK()` (`LK` is taken). `window.glimpseLook()` is a read-only peek for tests.
- Round 12 (code under "round 12" just before "/* memories slideshow"; `PFR`/`GCK`/`okAy`/`okVc`/`okGcd` just before `clean()`; test
  `tests/e2e49.js`): your own cut-out stickers (`mk_<id>` keys, `edStk()`) can go on posts in the editor (not in chat trays, `chatStk()`).
  Stories can carry `ay` {id, q, o} "Add yours" chains (`ayTray`, `ayHTML`, `ayOpen` modal `#aym`). `people/{uid}.sd` {friendUid: [day numbers]}
  (≤42 per friend, `sdBump` in `streakSave`) draws the "Our days" streak calendar (`calHTML`). `people/{uid}.pf` = seasonal profile frame key
  in `PFR` (`pfWrap`, `pfCard`). Posts can carry `vc` {a blob, d secs ≤15} voice captions (`vcEditor`, `vcTag`). Messages can carry `gcd`
  {k card in `GCK`, x note} gift cards with confetti (`gcdOpen`, `#gcdm`). New `WALLS` (doodle, critters, clouds, flowers) and photo-only
  `FILTERS` (Crayon, Sketch, Paper; `p:1`) plus Doodles. `window.glimpseR12()` is a read-only peek for tests.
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

## Game Night (the games app)

- `games/index.html`: games + chats only, no posts. Same Firebase project, sign-in and people docs as Glimpse; friends are
  the same (both follow each other). New users get a minimal `people/{uid}` doc. `games/party.html` is the pass-and-play
  "Game night" page (13 games on one phone, localStorage only).
- Uses Glimpse's `fb.js` and service worker (`window.GLIMPSE_SW='../sw.js'`), so notification tokens are shared; push links
  starting `games:` open the games app (sw.js `notificationclick`). Worker types `gn` (1:1) and `gng` (group).
- Collections: `gnp/{uid}` {av, hue, pic (photo "/_blob/…", else the av sticker), th: theme {s skin or "custom", h hue, p paper pattern, m auto/light/dark, t}, rec:["gameId|type|w/l/d|opponent"], groups:{gid:{name,members,t}}, left:[keys]};
  `gnc/{me}/to/{them}` {m, r} (1:1 chat, each side writes its own); `gngm/{owner~gid}/from/{uid}` {m, r} (group chat).
- Messages `{id,t,x|k|g,n}`; `g` = game move {i: game id, y: type, s:1 on the first move, v}. `gameState()` folds a game's
  moves in time order; types in `GAMES` (xo, c4, db, mm, sb sea battle, rv flip, pig, rps, hm, tv trivia, wy, nh never have I ever, ml most likely to, td). Only the newest message of a game draws its card.
- On one phone: every chat game also runs locally (`LOC`, code under "on one phone"): the same moves and `gameState()`, players
  `L0`, `L1`…, the card drawn as whoever's turn it is (`localMe()`), and a "pass the phone" screen between players in games with
  secrets (`HIDDEN`). Nothing is saved to Firestore; player names are kept in localStorage `gn-local-names`.
  Exception: in two-player scored games, "Player 1 is me" (`LOC.mine`, ticked by default) saves the result to `rec` with the
  opponent as `~Name` (`recordLocal()`), so one-phone wins earn medals; `~` opponents don't count as different friends.
- More games: `wd` word race, `yz` five dice, `fk` hot dice, `eq` emoji quiz, `dr` draw & guess (the drawing is a JPEG uploaded to
  `blobs/`, sent as `v.p`; the word comes from `drWord()` = game id + round, so it never travels in a message).
- Even more: `gm` five in a row (9×9), `nm` cookie jar (take 1–3, last cookie loses), `pb` pebbles (sowing game, `pbSow()`),
  `sc` word scramble (word from `scWord()` = game id + round), `tt` two truths & a lie (writer's `{s:[3], l}`, votes `{v}`),
  `rd` riddles (`RDQ`, like trivia), `rt` rate it (`RTQ`, 1–5 stars). Answer counts per ask game in `NOPT`.
- `gnp/{uid}` extras: `dw` daily word {d day number, g guesses, s solved, st streak, lw last solved day} (same word for everyone:
  `dailyAns(dayNo())`; friends' squares show once you finish), `ct` counters {tv quiz answers right, dg drawings guessed, nd nudges},
  `cq` your own questions {t, d, nh: [text], wy: [{a,b}]} (Firestore has no nested arrays), mixed into games by `pickCustom()`,
  `fr` profile frame (shown only if their wins reach `FRAMES`' need). `rec` entries are now "gameId|type|w/l/d|opponent|time36".
- My World (code under "my world", view 'world', Home card): make little people (`MWSK`/`MWHS`/`MWHC`/`MWOC`/`MWAC` palette
  indexes), feed/play/sleep (needs f/u/s drop per hour in `mwTick()`), they grow Baby→Kid→Teen→Grown-up by xp (`MWST`), earn
  coins, buy decor/houses (`MWIT`, house = +3 people, max 12), hang out to become friends (`fr`). Saved in localStorage
  `gn-world` and `gnp/{uid}.mw` (newer `t` wins, `mwClean()` sanitizes). Friends can visit (look only) from the friend sheet.
  Everything is hand-drawn SVG: `H()` = crayon fill (colour + `#mwhatch` hatching), wobble filters `#mwr`/`#mwr2` (defs injected
  once), landscape `mwBg()`. Shop items `MWIT` {n, c cost, g group, w width, h home, a art} (`tent` is the free starter, never sold);
  item `y` 0–100 maps to the ground by `mwTop()`, nearer = bigger (`mwScale()`). ✋ Move things = drag items (pointer events,
  `mwDrag`; `draw()` waits while dragging), sell back for half. Pets: `person.pet = {k, n, c}` (`MWPET`, colours `MWPC`), one each.
- Badges (`TROPHIES`) and the friends leaderboard are worked out on the phone from friends' `gnp` docs (`statsOf()`).
- Reactions: `rx:{messageOrGameId: emoji}` on your own side of the chat (`gnc/{me}/to/{them}`, `gngm/{key}/from/{me}`), '' = removed.
- Nudge: a "👋 Nudge!" text message (so it notifies), allowed 10 min after their last move, once per 30 min per game.
- Tabs: Home (daily word, your turn, waiting on friends), 2 Player (`TWO` + party.html two-player games), Group (`GRP` + party games), Chats, Friends, Me; guest mode shows the first three.
- Offline: sw.js precaches the games pages and fonts. Signed in and offline, the app opens from Firestore's cache with a
  "You're offline" note. With no account (or stuck loading offline) "📴 Play offline" starts guest mode (`GUEST`, uid 'guest'):
  one-phone games, party games and the daily word only, saved in localStorage `gn-guest`, no tabs.
- More games (code from "dominoes" on): `do` dominoes (v = tile*2+side, -1 draw, -2 pass), `sp` sea battle+ (v 100+i bomb 2×2,
  200+i radar, one of each per player), `gl` mini golf (`GLH` holes; the mover runs `glSim()` and sends {a,p,x,y,n}), `st` story
  time (free game, `STQ` prompts, lines can't be added twice in a row).
- Weekly challenge (`WCH`, `weekCh()`, Home card): finishing saves the week number in `gnp.wc`. Tournaments (bracket of one-phone
  games, localStorage `gn-tour`; a champion bumps `ct.tn`). ▶ Replay on finished chat games (`replaySheet()`).
- Voice notes in Game Night chats: 🎤 in the composer, message `{x:'🎤 Voice note', au:{p blob, d seconds}}` (`okAu`).
- My World extras: jobs (`MWJOB`, pay day in `mwDaily()`), school, birthdays, seasons/weather/holidays (`mwSeason`, `mwWeather`,
  `mwHoliday`), outfits/shoes/hair (`MWOT`, `MWSH`), babies for best-friend grown-ups (`pa` parents), pet tricks (`pet.px`),
  rooms inside homes (`r` {w,p,f,fu}, `mwRoomSheet`), daily gift (`dg`), fishing and apple catch (≤80 coins a day, `mg`).
  Gifts from visitors are DMs with `gf` {c coins, it item}; `mwClaim` collects them once (`gc` claimed ids).
- Play the computer (code under "play the computer"): one-phone games in `CPUG` have a 🤖 option (`LOC.cpu` 1 easy / 2 hard,
  player 2 is "Robo"). `cpuTick()` runs after every local move and plays L1 with `cpuMove()` (small searches via `cpuNeg` for
  xo/c4/pb/rv, heuristics for the rest; it never looks at hidden cards or ships). No medals; wins bump `ct.cw` (hard) / `ct.ce`.
- Daily puzzles (`view 'puz'`, Home card): 6×6 sudoku `suDay(dayNo())` (unique solution) and a 9×9 maze `mzDay()`, the same for
  everyone. Times in `gnp.dp` {d, su secs, mz secs, n, st streak, lw}; friends' times show once you finish. Draft in localStorage `gn-puz`.
- Holiday pack: `sw` snowball fight (simultaneous, throw/duck/make, first to 3 hits), `hq` holiday trivia (`HQ`), `hw` snowy words
  (`HW`, hangman). Always playable; listed on the tabs only while `holiday()` (Nov 25 – Jan 6).
- Ranked ladder (`ladder()`, Friends tab): Elo from everyone's `rec` (deduped by game id, '~' one-phone games skipped), tiers in `TIERS`.
- Rewards (`rewardsPanel()`, Me tab) unlock by badge count: sticker packs `STKX`, chat bubbles `gnp.bt` (`BTS`, friends see them),
  game card designs `gnp.cd2` (`CDS`, only you, `<html data-cd>`).
- My World garden: `MW.gd` plots [{k crop, t planted, w watered}] (2 free, up to 6, `MWPLOT` prices), crops `MWCROP` grow in real
  hours (watering = 30% faster, 3 instead of 2 picked), basket `MW.pn`, kitchen recipes `MWREC` → dishes `MW.fd`, given to people
  from their sheet. Our street (`view 'street'`) shows friends' worlds side by side. Photo mode (`mwSnap`) draws the world as one
  SVG → canvas → JPEG.
- Share to Glimpse: `toStory(blob,cap)` uploads to `blobs/` and appends a story to `people/{uid}.stories` (same shape as Glimpse's).
  Used by the world photo and "✨ Share my win" on finished chat games you won (`winStory`).
- Test: `tests/e2e31.js` (Glimpse's new bits: `tests/e2e32.js`; round 3: `tests/e2e34.js`).
- Round 4 (code from "round 4: quick games", test `tests/e2e36.js`): `qr` reaction test / `tp` tap race (simultaneous, played in the
  full-screen `#qko` overlay, `qkStart`); daily puzzles also have word search `wsDay()` and a 4×4 word-square crossword `CWS`/`CWC`
  (`gnp.dp.ws`/`cw`, local progress in `gn-puz`); seasonal events `season()` (Valentine's Feb 1–14 `vq`/`vw`, Halloween Oct 15–31
  `oq`/`ow`, summer Jun 15–Aug 31 `uq`/`uw`; Home banner `evCard()`, `<html data-ev>`).
- Online tournaments: `gnp/{owner}.otn = {id, y (in OTG), pl:[4 or 8 uids, '' = bye], t}`. Match game ids are `t{id}r{round}m{match}x{try}`;
  the bracket (`otnBracket`) is worked out on the phone from the two players' `rec` (a draw means another try). Champion bumps `ct.tn` once.
- Watch: `gnp.lv` (Me tab) lets friends watch; while you're in a 1:1 chat your newest non-secret game is mirrored into
  `gnp.live = {i, y, pl, ms:[{w,t,g}], t}` (`liveMirror`). Friends see "📺 Live now" on Home (`liveList`, games they're not in).
- My World round 4: quests `MW.qd`/`MW.qw` {d|w, c counters, done} (`MWQD`/`MWQW`, bumped by `mwQ(k)`), farm `MW.an` [{k,t}] (`MWAN`:
  chicken → egg, cow → milk; egg/milk live in `MWCROP` with index 5 = 1 so they're never planted; new recipes pancakes/omelette/ice cream),
  street plot `MW.sp` {k,t,w:[friends who watered]} (friends water it with a gift DM `gf.wt` = sp.t), trading = gift DMs with
  `gf.cr` crop / `gf.fd` dish / `gf.tr` decor item (all collected in `mwClaim` → `mw4Claim`), music loop `mwMusic()` with the 🔊 button
  (localStorage `gn-mwmus`, also off when Sounds are off).
- Round 5 (code from "round 5: colour cards", test `tests/e2e44.js`): `uc` colour cards (deck `UCD`, v = card*4 + chosen colour, -1 draw,
  -2 pass), `ck` checkers (v = from*64+to, captures forced, `ckMoves`, `d.chain` for multi-jumps), `ld` race home (dice `{r}` then `{t}`
  token, 3 tokens, ring of 24, `LDS` starts), `bg` word grid (simultaneous 2-minute round in the `#bgo` overlay; words checked against
  `games/words.txt` from SCOWL, see `WORDS-LICENSE.txt`; shared words score 0), `tc` team four in a row (free game, `{j}` join a team,
  `{go}` start, `{c}` column, `{seat}` on one phone). CPU for uc/ck/ld in `cpu5()`. `gnp.lg` {d, c 0–6, n} daily rewards (`lgCard`, coins to
  My World, a sticker from `LGST` per day), achievements sheet (`achvHTML`, progress parsed from each `TROPHIES` test), `gnp.ava` avatar
  {sk,hs,hc,ot,oc,ac,sh} drawn with `mwSvg` (`avaHead`, used by `av0` when there is no photo).
- My World round 5 (`mw5Click`, `mw5Clean`): vehicles `person.vh` (`MWVH`, 🛞 Ride), town shops (`MWIT` group `town` with `in` coins/hour,
  `MW.shc` last collected, ≤24 h saved up), night sky (moon phase `mwMoon()`, twinkling stars, summer fireflies), photo album `MW.al`
  [{p blob, t}] (≤12, friends can look), bakery rush (`mwB`), hide and seek with pets (`mwS`), weekly fishing tournament `gnp.ft` {w week, n, b}.

- Round 6 (code from "round 6: bean pockets", test `tests/e2e50.js`): `bp` bean pockets (Oware: pits 0–5 / 6–11, v = own pit 0–5,
  captures of 2–3 on the other side, `bpSow`/`bpCap`, CPU `cpuBp`), `hc` hide the cookie (each first move `{h}` = 3 cells scrambled with
  `hcEnc` and the game's `k`, so "hidden in the app"; then digs 0–24 with hot/warm/cold hints, a find digs again), `sd` spot the difference
  and `ms` memory race (simultaneous, played in the `#gno` overlay; moves {t secs, m misses} / {t, f flips}), `pr` picture relay (free game,
  draw → guess → draw…, up to 8 steps, `{p}`/`{g}`/`{end:1}`; drawn with the dr pad). Memory card packs `MMPK` (localStorage `gn-mmpack`,
  start `v.pk`); the art is all in `MMA`. Daily duel: `gnp.dd` {d, t, f}, deck `ddDeck(day)`. Seasons (`seasonView`, Friends tab): 4-week
  points race from `rec` (win 3, draw 1, `seasonPts`), last season's winner gets 👑. Doodle reactions: `RXD` added to `RX`, drawn by `rxE`.
- My World round 6 (`mw6Click`, `mw6Clean`, code just before `mwRoomEdit`): weather play `MW.wp` {d, k in `MWWP`} once a day (snowman,
  puddles, leaf pile, bubbles drawn by `mwWpArt`), pet homes (`MWIT` group `pethome`) and 🦴 treats (`mwTreat`), pet visits = gift DM
  `gf.pv` {k, c, n} → `MW.pv` (24 h, `mwVisitors`; one a day per friend in `MW.pvs`), weekend festival (`mwFestOn`, sheet `mwfest`, ring toss
  `mwRT`, `MW.fs` {w, d, n plays ≤3, b best, p week the `ferris` prize was won}), wallpapers `MWPATN` 4–7 (`mw6Patn`) and floor patterns
  `r.fp` (`MWFP`, `mw6Floor`), the street bus (`mwBusNext`, 🚌 Next stop while visiting).

## Account safety and privacy

- Report (⚑ on posts, stories, messages; 🚩 on profiles) writes `reports/{id}` and notifies the owner; Block exists.
- Profile → "Delete my account" re-checks the password (or Google), deletes the user's docs, media and auth account.
- `privacy.html` is the privacy policy (linked from sign-in and the delete card); `tools/flat.mjs` copies it.

## Streak reminders

- The worker has a cron trigger (`[triggers] crons` in `wrangler.toml`, hourly). `scheduled()` reads everyone's
  `name, streak, tz, strem, blocked, wrec, qh, mom` and, at 8 pm in each person's time zone, pushes "⏳ Your 🔥N streak with X ends
  tonight!" if they haven't messaged that friend today. Toggle: Profile → Notifications.

## Calls

- 1:1 voice and video calls are built in (WebRTC, code under "calls: 1:1 voice and video" in index.html). If the
  `rtc` rules aren't published yet, a 1:1 call falls back to a Jitsi link.
- Group calls (up to 8, code under "group calls") are a mesh: everyone connects to everyone. Starting one posts a
  `gc` card; people in the call mark `gcall:{id,sid,t}` on their own `gmsg` doc (refreshed every 15 s); pairs set up
  through `rtc/{them}/from/{me}` with `g` = group key and `sid`/`to` = which join it belongs to (lower uid offers).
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
- Apple's review rules for social apps: ways to **report** and **block** users, a way to **delete your account**,
  and a privacy policy. All four exist now (see "Account safety and privacy"); the owner must claim the report
  inbox so reports get read.
