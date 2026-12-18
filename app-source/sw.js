// Glimpse service worker: offline app shell + serving /_blob/<id> media (photos, videos, voice notes).
// Bump VERSION every time you upload a new Glimpse: that's how phones notice the update.
const VERSION = '52';
const SHELL='glimpse-shell-v'+VERSION,BLOBS='glimpse-blobs';
const FILES=['./','./index.html','./fb.js','./config.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/apple-touch-icon.png','./games/','./games/index.html',
  // Game Night works offline (games on one phone, party games, daily word)
  './games/party.html','./games/words.txt','./games/manifest.webmanifest','./games/icon-192.png','./games/apple-touch-icon.png',
  './games/fonts/gaegu-latin-400-normal.woff2','./games/fonts/gaegu-latin-700-normal.woff2','./games/fonts/mynerve-latin-400-normal.woff2','./games/fonts/patrick-hand-latin-400-normal.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>Promise.all(FILES.map(f=>c.add(new Request(f,{cache:'reload'})).catch(()=>{})))).catch(()=>{}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('glimpse-shell')&&k!==SHELL)await caches.delete(k);await self.clients.claim()})())});

const asking={};
function askPage(clientId,id){if(asking[id])return asking[id];
  return asking[id]=(async()=>{try{
    let cl=clientId&&await self.clients.get(clientId);
    const list=cl?[cl]:await self.clients.matchAll({type:'window'});
    for(const c of list){const b=await new Promise(res=>{const ch=new MessageChannel();const t=setTimeout(()=>res(null),45000);
        ch.port1.onmessage=m=>{clearTimeout(t);res(m.data&&m.data.ok?m.data.blob:null)};c.postMessage({type:'glimpse-blob',id},[ch.port2])});
      if(b)return b}
    return null}finally{setTimeout(()=>delete asking[id],500)}})()}

async function blobResponse(e,id){
  const key=new URL('/_blob/'+id,self.location.origin).href,cache=await caches.open(BLOBS);
  let r=await cache.match(key),blob;
  if(r)blob=await r.blob();
  else{blob=await askPage(e.clientId||e.resultingClientId,id);if(!blob)return new Response('',{status:404});
    await cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type||'application/octet-stream','Content-Length':String(blob.size)}})).catch(()=>{})}
  const type=blob.type||'application/octet-stream',size=blob.size,range=e.request.headers.get('range');
  const m=range&&/bytes=(\d*)-(\d*)/.exec(range);
  if(m&&size){let s=m[1]===''?Math.max(0,size-(+m[2])):+m[1],en=m[1]===''||m[2]===''?size-1:Math.min(+m[2],size-1);
    if(s>=size||s>en)return new Response('',{status:416,headers:{'Content-Range':'bytes */'+size}});
    return new Response(blob.slice(s,en+1),{status:206,headers:{'Content-Type':type,'Content-Range':`bytes ${s}-${en}/${size}`,'Content-Length':String(en-s+1),'Accept-Ranges':'bytes','Cache-Control':'private, max-age=31536000'}})}
  return new Response(blob,{headers:{'Content-Type':type,'Content-Length':String(size),'Accept-Ranges':'bytes','Cache-Control':'private, max-age=31536000'}})}

self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const url=new URL(req.url);if(url.origin!==self.location.origin)return;
  const i=url.pathname.indexOf('/_blob/');
  if(i>=0){const id=url.pathname.slice(i+7);if(/^[A-Za-z0-9_\-.~:@+]+$/.test(id))e.respondWith(blobResponse(e,id));return}
  // app files: network first (so updates arrive), cache when offline
  e.respondWith((async()=>{try{const r=await fetch(req.url,{cache:'no-cache',credentials:'same-origin'});if(!r.ok){const c=await caches.match(req,{ignoreSearch:true});if(c)return c}if(r.ok&&new URL(req.url).pathname.startsWith(new URL('./',self.location).pathname)){const c=await caches.open(SHELL);c.put(req,r.clone()).catch(()=>{})}return r}
    catch(err){const c=await caches.match(req,{ignoreSearch:true});if(c)return c;if(req.mode==='navigate'){const ix=await caches.match(new URL(url.pathname.includes('/games/')?'./games/index.html':'./index.html',self.location).href);if(ix)return ix}throw err}})())});

// ---- notifications ----
self.addEventListener('push',e=>{let d={};try{const j=e.data?e.data.json():{};d=j.data||j.notification||j}catch(x){d={body:e.data?e.data.text():''}}
  const icon=new URL(/^games:/.test(d.link||'')?'games/icon-192.png':'icons/icon-192.png',self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(d.title||'Glimpse',{body:d.body||'Something new on Glimpse',icon,badge:icon,tag:d.tag||undefined,renotify:!!d.tag,data:{link:d.link||''},...(/^call-/.test(d.tag||'')?{requireInteraction:true,vibrate:[400,200,400,200,400]}:{})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();const link=(e.notification.data&&e.notification.data.link)||'';
  e.waitUntil((async()=>{const cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const games=/^games:/.test(link); // Game Night lives in games/ under the same service worker
    for(const c of cs){if(c.url.startsWith(self.registration.scope)&&games===c.url.includes('/games/')){c.postMessage({type:'glimpse-open',link});try{return await c.focus()}catch(x){return}}}
    return self.clients.openWindow(new URL((games?'./games/':'./')+'?open='+encodeURIComponent(link),self.registration.scope).href)})())});
