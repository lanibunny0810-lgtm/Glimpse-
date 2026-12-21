// Glimpse notification sender: a Cloudflare Worker (free plan).
// Setup: Cloudflare dashboard → Workers & Pages → Create → "Hello World" worker → Edit code → paste this file → Deploy.
// Then Settings → Variables and Secrets → add a *Secret* named FIREBASE_SERVICE_ACCOUNT whose value is the whole
// service-account JSON file from Firebase (Project settings → Service accounts → Generate new private key).
//
// What it does: the Glimpse app calls POST /notify after you message, follow, like or comment. The worker checks who
// is asking (their Firebase sign-in), checks in the database that the thing really happened, writes the notification
// text itself, and sends it with Firebase Cloud Messaging to the right person's devices. Nobody can send made-up text.

const enc = new TextEncoder(), dec = new TextDecoder();
const b64u = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64uStr = s => b64u(enc.encode(s));
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
const cache = { jwks: null, jwksExp: 0, tok: null, tokExp: 0 };

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

/* ---------- who is asking: verify the Firebase ID token ---------- */
async function getJwks(env) {
  if (cache.jwks && cache.jwksExp > Date.now()) return cache.jwks;
  const r = await fetch(env.JWKS_URL || 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!r.ok) throw new HttpError(503, 'keys unavailable');
  const m = /max-age=(\d+)/.exec(r.headers.get('cache-control') || '');
  cache.jwks = await r.json(); cache.jwksExp = Date.now() + (m ? +m[1] : 3600) * 1000;
  return cache.jwks;
}
async function verifyIdToken(token, env, project) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new HttpError(401, 'bad token');
  let header, payload;
  try { header = JSON.parse(dec.decode(unb64u(parts[0]))); payload = JSON.parse(dec.decode(unb64u(parts[1]))); } catch (e) { throw new HttpError(401, 'bad token'); }
  if (!env.EMULATOR) {
    if (header.alg !== 'RS256') throw new HttpError(401, 'bad token');
    const jwk = ((await getJwks(env)).keys || []).find(k => k.kid === header.kid);
    if (!jwk) throw new HttpError(401, 'unknown key');
    const key = await crypto.subtle.importKey('jwk', jwk, RSA, false, ['verify']);
    const ok = await crypto.subtle.verify(RSA, key, unb64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
    if (!ok) throw new HttpError(401, 'bad signature');
  }
  const now = Math.floor(Date.now() / 1000);
  if (payload.aud !== project || payload.iss !== 'https://securetoken.google.com/' + project) throw new HttpError(401, 'wrong project');
  if (!(payload.exp > now) || payload.iat > now + 300 || !payload.sub) throw new HttpError(401, 'expired');
  return String(payload.sub);
}

/* ---------- Google access token from the service account ---------- */
async function accessToken(sa, env) {
  if (env.EMULATOR) return 'owner';
  if (cache.tok && cache.tokExp > Date.now() + 60000) return cache.tok;
  const now = Math.floor(Date.now() / 1000);
  const claim = { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 };
  const unsigned = b64uStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64uStr(JSON.stringify(claim));
  const der = Uint8Array.from(atob(String(sa.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, RSA, false, ['sign']);
  const sig = await crypto.subtle.sign(RSA, key, enc.encode(unsigned));
  const r = await fetch(env.TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + unsigned + '.' + b64u(sig) });
  if (!r.ok) throw new HttpError(503, 'Google sign-in for the worker failed. Check the FIREBASE_SERVICE_ACCOUNT secret.');
  const j = await r.json(); cache.tok = j.access_token; cache.tokExp = Date.now() + (j.expires_in || 3600) * 1000;
  return cache.tok;
}

/* ---------- Firestore (REST) ---------- */
function decodeValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodeValue);
  return null;
}
function decodeFields(f) { const o = {}; for (const k in f) o[k] = decodeValue(f[k]); return o; }
function makeDb(env, project, tok) {
  const base = (env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/projects/${project}/databases/(default)/documents/`;
  const enc = p => p.split('/').map(encodeURIComponent).join('/');
  return {
    async get(path) {
      const r = await fetch(base + enc(path), { headers: { Authorization: 'Bearer ' + tok } });
      if (r.status === 404) return null;
      if (!r.ok) throw new HttpError(503, 'database unavailable');
      return decodeFields((await r.json()).fields || {});
    },
    async list(coll, fields) { // every document in a collection, only the named fields
      const out = {}; let page = '';
      for (let i = 0; i < 50; i++) {
        const q = 'pageSize=300' + fields.map(f => '&mask.fieldPaths=' + encodeURIComponent(f)).join('') + (page ? '&pageToken=' + encodeURIComponent(page) : '');
        const r = await fetch(base + enc(coll) + '?' + q, { headers: { Authorization: 'Bearer ' + tok } });
        if (!r.ok) throw new HttpError(503, 'database unavailable');
        const j = await r.json();
        for (const d of j.documents || []) out[String(d.name).split('/').pop()] = decodeFields(d.fields || {});
        if (!j.nextPageToken) break; page = j.nextPageToken;
      }
      return out;
    },
    async setTokens(uid, tokens) {
      await fetch(base + enc('push/' + uid) + '?updateMask.fieldPaths=tokens', { method: 'PATCH', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { tokens: { arrayValue: { values: tokens.map(t => ({ stringValue: t })) } } } }) }).catch(() => {});
    }
  };
}

/* ---------- what to say ---------- */
const s = (v, n) => String(v == null ? '' : v).slice(0, n);
const cut = (t, n = 120) => { t = s(t, 400).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const latest = arr => (Array.isArray(arr) ? arr : []).filter(m => m && typeof m === 'object').sort((a, b) => (+b.t || 0) - (+a.t || 0))[0];
const fresh = m => m && +m.t > Date.now() - 24 * 3600 * 1000;
const snip = m => (m.gs && typeof m.gs === 'object') ? 'added to the group story 🎞️' : m.gc ? 'started a group call' : m.p ? 'sent a photo' : m.c ? 'started a video call' : m.a ? 'sent a voice message' : m.k ? 'sent a sticker' : cut(m.text);
const arr = v => Array.isArray(v) ? v : [];
const ID = /^[A-Za-z0-9_\-]{1,128}$/;
/* someone muted this chat (their private settings doc rposts/{u}/to/{u}, field mu = chat keys: the friend's uid or the group key) */
/* does this text @mention that username? */
const hasAt = (t, h) => !!h && new RegExp('@' + String(h).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9_])', 'i').test(s(t, 400));
const muted = async (db, u, key) => { try { const d = await db.get(`rposts/${u}/to/${u}`); return arr(d && d.mu).includes(key); } catch (e) { return false; } };

async function compose(b, me, sender, db) {
  const nm = cut(me.name || 'Someone', 40), type = s(b.type, 20);
  const to = s(b.to, 128), pid = s(b.pid, 40);
  const need = ok => { if (!ok) throw new HttpError(403, 'nothing to notify about'); };
  if (type === 'test') return { to: [sender], title: 'Glimpse', body: '🔔 Test notification! Your Glimpse notifications are working.', link: '', tag: 'test' };
  if (['dm', 'call', 'follow', 'accept', 'like', 'comment', 'tag', 'mention', 'spwant', 'spcm', 'qb'].includes(type)) need(ID.test(to) && to !== sender);
  if (type === 'dm') {
    const d = await db.get(`dms/${sender}/to/${to}`); const m = latest(d && d.m); need(fresh(m));
    if (await muted(db, to, sender)) return { to: [], title: nm, body: '', link: '', tag: 'muted' };
    return { to: [to], title: nm, body: snip(m), link: 'chat:' + sender, tag: 'dm-' + sender };
  }
  if (type === 'call') { // someone is ringing you right now (the ring lives at rtc/{you}/from/{them} for under a minute)
    const r = await db.get(`rtc/${to}/from/${sender}`); need(r && r.st === 'ring' && +r.t > Date.now() - 60 * 1000);
    return { to: [to], title: nm, body: r.kind === 'a' ? '📞 Incoming voice call' : '📹 Incoming video call', link: 'call:' + sender, tag: 'call-' + sender };
  }
  if (type === 'report') { // tell the Glimpse owner a report came in (only for a real, fresh report by this person)
    const rid = s(b.rid, 40); need(/^r[a-z0-9]{6,30}$/.test(rid));
    const r = await db.get('reports/' + rid); need(r && r.by === sender && +r.t > Date.now() - 10 * 60 * 1000);
    const own = await db.get('admin/owner'); need(own && ID.test(own.uid || ''));
    return { to: [own.uid], title: 'Glimpse', body: '🚩 New report. Tap to review it.', link: 'reports', tag: 'report-' + rid };
  }
  if (type === 'group') {
    const key = s(b.key, 300), [o, g] = key.split('~'); need(ID.test(o || '') && /^[A-Za-z0-9]{1,40}$/.test(g || ''));
    const owner = await db.get('people/' + o); const G = owner && owner.groups && owner.groups[g]; need(G);
    const members = [o, ...arr(G.members)].filter((v, i, a) => a.indexOf(v) === i); need(members.includes(sender));
    const d = await db.get(`gmsg/${sender}/g/${key}`); const m = latest(d && d.m); need(fresh(m));
    const rcpt = [];
    for (const u of members.slice(0, 15)) { if (u === sender || !ID.test(u)) continue; const p = await db.get('people/' + u); if (p && !arr(p.left).includes(key) && !(await muted(db, u, key))) rcpt.push(u); }
    return { to: rcpt, title: cut(G.name || 'Group', 40), body: nm + ': ' + snip(m), link: 'group:' + key, tag: 'g-' + key };
  }
  if (type === 'gn' || type === 'gng') { // Game Night (the games app): a chat message or a game move
    const gsnip = m => m.k ? cut(m.k, 16) : m.x ? cut(m.x) : cut(m.n || '🎲 made a move', 80);
    if (type === 'gn') {
      need(ID.test(to) && to !== sender);
      const d = await db.get(`gnc/${sender}/to/${to}`); const m = latest(d && d.m); need(fresh(m));
      return { to: [to], title: nm + ' · Game Night', body: gsnip(m), link: 'games:chat:' + sender, tag: 'gn-' + sender };
    }
    const key = s(b.key, 300), [o, g] = key.split('~'); need(ID.test(o || '') && /^[A-Za-z0-9]{1,40}$/.test(g || ''));
    const gp = await db.get('gnp/' + o); const G = gp && gp.groups && gp.groups[g]; need(G);
    const members = [o, ...arr(G.members)].filter((v, i, a) => a.indexOf(v) === i); need(members.includes(sender));
    const d = await db.get(`gngm/${key}/from/${sender}`); const m = latest(d && d.m); need(fresh(m));
    const rcpt = [];
    for (const u of members.slice(0, 15)) { if (u === sender || !ID.test(u)) continue; const p = await db.get('gnp/' + u); if (!arr(p && p.left).includes(key)) rcpt.push(u); }
    return { to: rcpt, title: cut(G.name || 'Group', 40) + ' · Game Night', body: nm + ': ' + gsnip(m), link: 'games:group:' + key, tag: 'gng-' + key };
  }
  if (type === 'follow') {
    need(arr(me.following).includes(to)); const them = await db.get('people/' + to); need(them);
    const pending = !!them.priv && !arr(them.approved).includes(sender);
    return { to: [to], title: 'Glimpse', body: pending ? `${nm} wants to follow you` : `${nm} started following you`, link: pending ? 'friends' : 'profile:' + sender, tag: 'f-' + sender };
  }
  if (type === 'accept') {
    need(arr(me.approved).includes(to));
    return { to: [to], title: 'Glimpse', body: `${nm} accepted your follow request`, link: 'profile:' + sender, tag: 'a-' + sender };
  }
  if (type === 'tag') { // you were @tagged in the caption of a post they just shared
    const them = await db.get('people/' + to); need(them && them.handle && !arr(them.blocked).includes(sender));
    let p = arr(me.posts).find(x => x && x.id === pid);
    if (!p) { const rp = await db.get(`rposts/${sender}/to/${to}`); p = rp && arr(rp.p).find(x => x && x.id === pid); }
    need(p && fresh(p) && hasAt(p.cap, them.handle));
    return { to: [to], title: 'Glimpse', body: `${nm} tagged you in a post`, link: `post:${sender}:${pid}`, tag: `t-${pid}` };
  }
  if (type === 'mention') { // you were @mentioned in their newest comment on a post
    const ow = s(b.ow, 128); need(ID.test(ow));
    const them = await db.get('people/' + to); need(them && them.handle && !arr(them.blocked).includes(sender));
    const c = latest(arr(me.comments).filter(x => x && x.pid === pid)); need(fresh(c) && hasAt(c.text, them.handle));
    return { to: [to], title: 'Glimpse', body: `${nm} mentioned you: ${cut(c.text, 100)}`, link: `post:${ow}:${pid}`, tag: `m-${pid}-${sender}` };
  }
  if (type === 'like' || type === 'comment') {
    const them = await db.get('people/' + to); need(them);
    let has = arr(them.posts).some(p => p && p.id === pid);
    if (!has) { const rp = await db.get('rposts/' + to + '/to/' + sender); has = !!rp && arr(rp.p).some(p => p && p.id === pid); } // a post shared only with chosen people
    need(has);
    if (type === 'like') { need(arr(me.liked).includes(pid)); return { to: [to], title: 'Glimpse', body: `${nm} liked your post`, link: `post:${to}:${pid}`, tag: `l-${pid}-${sender}` }; }
    const c = latest(arr(me.comments).filter(x => x && x.pid === pid)); need(fresh(c));
    return { to: [to], title: 'Glimpse', body: `${nm} commented: ${cut(c.text, 100)}`, link: `post:${to}:${pid}`, tag: `c-${pid}-${sender}` };
  }
  if (type === 'spot') { // they just pinned a new place on the friends' places map: tell their friends
    const sp = arr(me.spots).find(x => x && x.id === pid); need(sp && +sp.t > Date.now() - 10 * 60 * 1000);
    const rcpt = [];
    for (const u of arr(me.following).slice(0, 40)) {
      if (!ID.test(u) || u === sender || arr(me.blocked).includes(u) || (me.priv && !arr(me.approved).includes(u))) continue;
      const p = await db.get('people/' + u); if (p && arr(p.following).includes(sender) && p.spn !== false && !arr(p.blocked).includes(sender)) rcpt.push(u);
    }
    return { to: rcpt, title: 'Glimpse', body: `📍 ${nm} added ${cut(sp.n, 50)} to the places map`, link: `places:${sender}|${pid}`, tag: 'sp-' + pid };
  }
  if (type === 'spwant' || type === 'spcm') { // they want to go to / commented on one of your places
    const them = await db.get('people/' + to); const sp = them && arr(them.spots).find(x => x && x.id === pid);
    need(sp && them.spn !== false && !arr(them.blocked).includes(sender));
    if (type === 'spwant') { need(arr(me.spw).includes(`${to}|${pid}`)); return { to: [to], title: 'Glimpse', body: `💛 ${nm} wants to go to ${cut(sp.n, 50)}`, link: `places:${to}|${pid}`, tag: `spw-${pid}-${sender}` }; }
    const c = latest(arr(me.spcm).filter(x => x && x.k === `${to}|${pid}`)); need(fresh(c));
    return { to: [to], title: 'Glimpse', body: `💬 ${nm} on ${cut(sp.n, 40)}: ${cut(c.x, 80)}`, link: `places:${to}|${pid}`, tag: `spc-${pid}-${sender}` };
  }
  if (type === 'vid') { // they just posted a video: tell everyone subscribed to their channel
    const p = arr(me.posts).find(x => x && x.id === pid && x.vid); need(p && fresh(p) && !(+p.at > Date.now()));
    const all = await db.list('people', ['subs', 'blocked', 'following']), rcpt = [];
    for (const [u, q] of Object.entries(all)) {
      if (u === sender || !ID.test(u) || !arr(q && q.subs).includes(sender) || arr(q.blocked).includes(sender) || arr(me.blocked).includes(u)) continue;
      if (me.priv && !(arr(me.approved).includes(u) && arr(q.following).includes(sender))) continue; // private accounts: only approved followers
      rcpt.push(u); if (rcpt.length >= 50) break;
    }
    const title = cut(String(p.cap || '').split('\n')[0] || 'a new video', 60);
    return { to: rcpt, title: 'Glimpse', body: `📺 ${nm} posted: ${title}`, link: `watch:${sender}|${pid}`, tag: 'vid-' + pid };
  }
  if (type === 'qb') { // a question for your question box
    const them = await db.get('people/' + to); need(them && !arr(them.blocked).includes(sender));
    const q = latest(arr(me.qb).filter(x => x && x.to === to && x.id === pid)); need(fresh(q));
    return { to: [to], title: 'Glimpse', body: `📮 ${nm} sent you a question`, link: 'qbox', tag: 'qb-' + sender };
  }
  throw new HttpError(400, 'unknown type');
}

/* ---------- streak reminders (runs every hour from the cron trigger in wrangler.toml) ----------
   At 8 pm in each person's own time zone (people/{uid}.tz, saved by the app), anyone with a 🔥 streak of 2+ days
   who hasn't messaged that friend today gets one reminder. Turned off with people/{uid}.strem = false. */
const REMIND_HOUR = 20;
function streakReminders(people, now = Date.now()) {
  const out = [];
  for (const [u, me] of Object.entries(people)) {
    if (!me || me.strem === false || !Number.isInteger(me.tz) || Math.abs(me.tz) > 900) continue;
    const local = now - me.tz * 60000;
    if (Math.floor(local / 3600000) % 24 !== REMIND_HOUR) continue;
    const today = Math.floor(local / 864e5), list = [];
    for (const [o, a] of Object.entries(me.streak && typeof me.streak === 'object' ? me.streak : {})) {
      const f = people[o], b = f && f.streak && f.streak[u];
      if (!Array.isArray(a) || !Array.isArray(b) || arr(me.blocked).includes(o) || arr(f.blocked).includes(u)) continue;
      const e = Math.min(+a[1], +b[1]), st = Math.max(+a[0], +b[0]);
      if (!(e >= today - 1 && e >= st) || +a[1] >= today) continue; // no streak, or you already messaged them today
      const n = e - st + 1; if (n >= 2) list.push({ o, n, name: s(f.name, 40).split(' ')[0] || 'your friend' });
    }
    if (!list.length) continue;
    list.sort((x, y) => y.n - x.n);
    const top = list[0];
    out.push({ to: [u], title: 'Glimpse', tag: 'streak',
      body: list.length === 1 ? `⏳ Your 🔥${top.n} streak with ${top.name} ends tonight! Send a message to keep it going.`
        : `⏳ Your streaks with ${list.slice(0, 3).map(x => x.name).join(', ')}${list.length > 3 ? ' and more' : ''} end tonight! Send a message to keep them going.`,
      link: list.length === 1 ? 'chat:' + top.o : 'chats' });
  }
  return out;
}
/* ---------- weekly recap (same cron): Sunday 6 pm in your time zone, unless people/{uid}.wrec is false ---------- */
const RECAP_HOUR = 18;
function weeklyRecaps(people, now = Date.now()) {
  const out = [];
  for (const [u, me] of Object.entries(people)) {
    if (!me || me.wrec === false || !Number.isInteger(me.tz) || Math.abs(me.tz) > 900) continue;
    const local = new Date(now - me.tz * 60000);
    if (local.getUTCDay() === 0 && local.getUTCHours() === RECAP_HOUR) out.push({ to: [u], title: 'Glimpse', body: '📊 Your week on Glimpse is ready! Tap to see your recap.', link: 'recap', tag: 'recap' });
  }
  return out;
}
/* ---------- Glimpse time (same cron): one surprise hour a day, 10 am–8 pm local, picked from the local day number
   (the app uses the same momHour). Off with people/{uid}.mom = false. ---------- */
const momHour = d => 10 + ((d * 2654435761) >>> 0) % 11;
function glimpseTime(people, now = Date.now()) {
  const out = [];
  for (const [u, me] of Object.entries(people)) {
    if (!me || me.mom === false || !Number.isInteger(me.tz) || Math.abs(me.tz) > 900) continue;
    const local = now - me.tz * 60000, day = Math.floor(local / 864e5), hour = Math.floor(local / 36e5) % 24;
    if (hour === momHour(day)) out.push({ to: [u], title: 'Glimpse', body: '📸 It’s Glimpse time! Share what you’re doing right now.', link: 'feed', tag: 'mom' });
  }
  return out;
}
/* ---------- quiet hours: people/{uid}.qh = [from, to] local hours; nothing is sent in between ---------- */
function isQuiet(p, now = Date.now()) {
  const q = p && p.qh; if (!Array.isArray(q) || q.length !== 2 || !Number.isInteger(p.tz) || Math.abs(p.tz) > 900) return false;
  const [a, b] = q.map(Number); if (!(a >= 0 && a <= 23 && b >= 0 && b <= 23) || a === b) return false;
  const h = new Date(now - p.tz * 60000).getUTCHours();
  return a < b ? h >= a && h < b : h >= a || h < b;
}
async function runReminders(env, now = Date.now()) {
  let sa; try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || ''); } catch (e) { return { sent: 0, error: 'not set up' }; }
  if (!sa || !sa.project_id) return { sent: 0, error: 'not set up' };
  const tok = await accessToken(sa, env), db = makeDb(env, sa.project_id, tok);
  const people = await db.list('people', ['name', 'streak', 'tz', 'strem', 'blocked', 'wrec', 'qh', 'mom']);
  let sent = 0; const ns = [...streakReminders(people, now), ...weeklyRecaps(people, now), ...glimpseTime(people, now)];
  for (const n of ns) sent += (await sendAll(n, db, env, sa.project_id, tok, now)).sent;
  return { people: ns.length, sent };
}

/* ---------- send ---------- */
async function sendAll(n, db, env, project, tok, now = Date.now()) {
  let sent = 0, count = 0; const errs = [];
  for (const uid of n.to) {
    if (n.tag !== 'test') { const me = await db.get('people/' + uid).catch(() => null); if (isQuiet(me, now)) continue; } // their quiet hours
    const p = await db.get('push/' + uid); const tokens = arr(p && p.tokens).filter(t => typeof t === 'string').slice(0, 10);
    count += tokens.length; if (!tokens.length) continue;
    const dead = [];
    for (const t of tokens) {
      const r = await fetch((env.FCM_URL || 'https://fcm.googleapis.com') + `/v1/projects/${project}/messages:send`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token: t, data: { title: n.title, body: n.body, link: n.link, tag: n.tag }, webpush: { headers: { Urgency: 'high', TTL: '86400' } } } })
      });
      if (r.ok) sent++;
      else { const txt = await r.text().catch(() => ''); errs.push(r.status + ' ' + txt.replace(/\s+/g, ' ').slice(0, 140)); if (r.status === 404 || /UNREGISTERED|registration-token-not-registered|INVALID_ARGUMENT/.test(txt)) dead.push(t); }
    }
    if (dead.length) await db.setTokens(uid, tokens.filter(t => !dead.includes(t)));
  }
  return { sent, tokens: count, errs };
}

// Explains what is wrong with the secret without ever showing any of it.
function setupCheck(env, sa) {
  const raw = env.FIREBASE_SERVICE_ACCOUNT;
  if (raw === undefined || raw === null || raw === '') {
    const near = Object.keys(env).filter(k => /fire|service|account|secret|key/i.test(k));
    return { ok: false, problem: 'missing', message: near.length
      ? `The secret isn't called exactly FIREBASE_SERVICE_ACCOUNT. Found a setting named: ${near.map(k => JSON.stringify(k)).join(', ')}. Rename it (or delete it and add it again) with the exact name FIREBASE_SERVICE_ACCOUNT.`
      : 'There is no FIREBASE_SERVICE_ACCOUNT secret on this worker yet. Add it in Settings → Variables and Secrets (Type: Secret), then press Deploy.' };
  }
  const t = String(raw).trim();
  if (!sa) return { ok: false, problem: 'not-whole-file', message: `FIREBASE_SERVICE_ACCOUNT is there, but it isn't the whole key file, so it can't be read (it is ${t.length} characters long; the whole file is usually about 2,300). ` +
    (t.startsWith('{') ? '' : 'It should start with { . ') + (t.endsWith('}') ? '' : 'It should end with } . ') + 'Edit the secret and paste the entire file again.' };
  const miss = ['project_id', 'private_key', 'client_email'].filter(k => !sa[k]);
  if (miss.length) return { ok: false, problem: 'wrong-file', message: `FIREBASE_SERVICE_ACCOUNT can be read but is missing ${miss.join(', ')}. Make sure you pasted the service-account key file from Firebase (Project settings → Service accounts → Generate new private key).` };
  return { ok: true, message: 'Glimpse notifications are running for ' + sa.project_id };
}

// Optional: Cloudflare's free TURN relay. Add TURN_KEY_ID and TURN_KEY_API_TOKEN (Realtime → TURN Server) as worker secrets.
async function turnServers(env) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return { iceServers: [] };
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`,
    { method: 'POST', headers: { Authorization: 'Bearer ' + env.TURN_KEY_API_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }) });
  if (!r.ok) return { iceServers: [], error: 'turn ' + r.status };
  const j = await r.json().catch(() => ({}));
  const list = Array.isArray(j.iceServers) ? j.iceServers : j.iceServers ? [j.iceServers] : [];
  // browsers stall on port 53, so leave those addresses out
  return { iceServers: list.map(x => ({ ...x, urls: [].concat(x.urls || []).filter(u => !/:53(\?|$)/.test(u)) })).filter(x => x.urls.length) };
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(runReminders(env, event.scheduledTime || Date.now()).catch(() => {})); },
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    let sa;
    try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || ''); } catch (e) { sa = null; }
    const url = new URL(req.url);
    if (req.method === 'GET') return json(setupCheck(env, sa), sa && sa.project_id && sa.private_key && sa.client_email ? 200 : 500);
    if (req.method === 'POST' && url.pathname === '/turn') { // relay servers so calls connect on any network
      if (!sa || !sa.project_id) return json({ iceServers: [] });
      try { await verifyIdToken((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env, sa.project_id); return json(await turnServers(env)); }
      catch (e) { return json({ error: e.message || 'error' }, e.status || 500); }
    }
    if (req.method !== 'POST' || url.pathname !== '/notify') return json({ error: 'not found' }, 404);
    if (!sa || !sa.project_id) return json({ error: 'worker not set up' }, 500);
    try {
      const project = sa.project_id;
      const sender = await verifyIdToken((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env, project);
      const body = await req.json().catch(() => ({}));
      const tok = await accessToken(sa, env), db = makeDb(env, project, tok);
      const me = await db.get('people/' + sender); if (!me) throw new HttpError(403, 'no profile');
      const n = await compose(body, me, sender, db);
      const r = await sendAll(n, db, env, project, tok);
      return json({ sent: r.sent, tokens: r.tokens, fcm: r.errs.slice(0, 2) });
    } catch (e) { return json({ error: e.message || 'error' }, e.status || 500); }
  }
};
