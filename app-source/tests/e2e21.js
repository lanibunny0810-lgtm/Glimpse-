// The iPhone app (ios-app/): the same web app, but with window.GlimpseNative set and no service worker.
// Here the native plugins are faked, so this checks the app's own iPhone-only code paths in a normal browser:
// photos and voice notes without sw.js, native Google/Apple sign-in, notification codes saved to push/{uid}.ios.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;window.GLIMPSE_PUSH_URL="http://localhost:5059";`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5050);
const log=(...a)=>console.log(...a);let fails=0;const ok=(c,m)=>{log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
// what ios-app/native-entry.js provides in the real app, faked
const fakeNative=who=>{const S=window.__native={calls:[],listeners:{},plays:[]};
  const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){S.plays.push(this.src);return P.call(this)};
  const idt=JSON.stringify({sub:'idp-'+who,email:who+'@idp.example.com',email_verified:true});
  window.GlimpseNative={platform:'ios',webURL:'https://example.test/glimpse/',
    auth:{signInWithGoogle:async()=>{S.calls.push('google');return{credential:{providerId:'google.com',idToken:idt}}},
      signInWithApple:async()=>{S.calls.push('apple');return{credential:{providerId:'apple.com',idToken:idt,nonce:'raw-nonce'}}},signOut:async()=>{S.calls.push('signOut')}},
    messaging:{checkPermissions:async()=>({receive:localStorage.getItem('fake-perm')||'prompt'}),requestPermissions:async()=>{localStorage.setItem('fake-perm','granted');return{receive:'granted'}},
      getToken:async()=>({token:'ios-fake-token-'+who}),deleteToken:async()=>{S.calls.push('deleteToken')},addListener:async(n,f)=>{S.listeners[n]=f;return{remove(){}}}}}};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const errs=[];global.ERRS=errs;global.PAGES=[];
async function open(name){const ctx=await b.newContext({viewport:{width:420,height:900},permissions:['camera','microphone']});await ctx.addInitScript(fakeNative,name.toLowerCase());const p=await ctx.newPage();PAGES.push(p);
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @@ '+String(e.stack).slice(0,300)));p.on('console',m=>{if(m.type()==='error'&&!/404|favicon|ERR_|Failed to load resource/.test(m.text()))errs.push(name+' console: '+m.text())});
  await p.goto('http://localhost:5050/');await p.waitForSelector('#auf',{timeout:20000});return{p,ctx}}
async function join(x,name){await x.p.waitForSelector('#jf',{timeout:20000});if(name){await x.p.fill('#jf [name=name]',name);await x.p.fill('#jf [name=handle]',name.toLowerCase()+'.test')}await x.p.click('#jf .btn');await x.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  x.uid=await x.p.evaluate(async()=>(await window.claude.use('user')).id());return x}
async function person(name,email){const x=await open(name);
  await x.p.fill('#auf [name=name]',name);await x.p.fill('#auf [name=email]',email);await x.p.fill('#auf [name=pw]','sunshine123');await x.p.click('#auf .btn');return join(x)}
const A=await person('Alice','alice@example.com'),B=await person('Bob','bob@example.com');
ok(A.uid&&B.uid&&A.uid!==B.uid,'email sign-up works in the app');
ok(await A.p.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length===0&&!navigator.serviceWorker.controller),'no service worker in the app');
ok(await A.p.evaluate(()=>document.documentElement.classList.contains('native')&&getComputedStyle(document.querySelector('.top')).paddingTop!==''),'app marks itself native so the top bar clears the iPhone clock');

// photos without the service worker
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-opencam=photo]');await A.p.waitForSelector('#camc');await A.p.waitForTimeout(1500);
await A.p.click('#camshot');await A.p.waitForSelector('#big');await A.p.fill('#cap','hello from the iPhone app');await A.p.click('#share');await A.p.waitForSelector('.post',{timeout:20000});
const shown=p=>p.waitForFunction(()=>{const i=document.querySelector('.post img.shot');return i&&i.src.startsWith('blob:')&&i.complete&&i.naturalWidth>0},null,{timeout:20000}).then(()=>true,()=>false);
ok(await shown(A.p),'my own new photo shows (blob: address, loaded)');
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.post',{timeout:20000});
ok(await shown(B.p),'a friend’s photo downloads and shows without the service worker');
await B.p.reload();await B.p.waitForSelector('.post',{timeout:20000});ok(await shown(B.p),'still shows after reopening the app');await B.p.screenshot({path:SP+'ios1.png'});

// voice note: recorded, then played by the friend
await A.p.click('.tabs [data-go=friends]');await A.p.click(`.who[data-user="${B.uid}"]`);await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${B.uid}"]`);
await A.p.waitForSelector('#cf');ok(await A.p.evaluate(()=>{scrollTo(0,1e6);const b=document.querySelector('.composer').getBoundingClientRect().bottom;return Math.abs(b-innerHeight)<=2}),'chat message box sits at the bottom of the screen in the app: '+await A.p.evaluate(()=>[Math.round(document.querySelector('.composer').getBoundingClientRect().bottom),innerHeight].join('/')));
await A.p.waitForSelector('#cf');await A.p.waitForTimeout(500);await A.p.click('#micb');await A.p.waitForSelector('.recbar');await A.p.waitForTimeout(1800);await A.p.click('#recsend');
await A.p.waitForSelector('.vn',{timeout:20000});
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('.vn .vplay',{timeout:20000});
await B.p.click('.vn .vplay'); // tapped straight away, before or after the download finished: both must end up playing
const played=await B.p.waitForFunction(()=>window.__native.plays.some(s=>s.startsWith('blob:')),null,{timeout:20000}).then(()=>true,()=>false);
ok(played&&await B.p.evaluate(()=>window.__native.plays.every(s=>s.startsWith('blob:'))),'voice note plays from the downloaded copy: '+JSON.stringify(await B.p.evaluate(()=>window.__native.plays.map(s=>s.slice(0,5)))));
ok(await B.p.waitForFunction(()=>document.querySelector('.vn .vplay').dataset.src.startsWith('blob:'),null,{timeout:10000}).then(()=>true,()=>false),'voice note button points at the downloaded copy');

// notifications: the native code goes to push/{uid}.ios, never to the website list
const push=()=>B.p.evaluate(async u=>{const s=await (await window.claude.use('db')).doc('push/'+u).get();return s.exists?s.data():null},B.uid);
ok(await B.p.evaluate(()=>GlimpseFB.pushState())==='off','notifications start off');
ok(await B.p.evaluate(()=>GlimpseFB.enablePush())==='on'&&await B.p.evaluate(()=>GlimpseFB.pushState())==='on','turning notifications on asks the phone and works');
let d=await push();ok(d&&JSON.stringify(d.ios)==='["ios-fake-token-bob"]'&&!d.tokens,'iPhone code saved in the ios list only: '+JSON.stringify(d&&{ios:d.ios,tokens:d.tokens}));
const tp=await B.p.evaluate(()=>GlimpseFB.testPush());ok(tp.step==='reach','test button gets past the phone-permission step (no worker in this test): '+JSON.stringify(tp));
// tapping a notification opens the chat
await B.p.goto('http://localhost:5050/');await B.p.waitForSelector('.post',{timeout:20000});await B.p.waitForTimeout(500);
await B.p.evaluate(u=>window.__native.listeners.notificationActionPerformed({actionId:'tap',notification:{data:{link:'chat:'+u,title:'Alice',body:'hi'}}}),A.uid);
ok(await B.p.waitForSelector('#cf',{timeout:8000}).then(()=>true,()=>false),'tapping a notification opens that chat');
// …also when the app was closed: the link arrives before the app has finished starting
await B.p.goto('http://localhost:5050/');await B.p.evaluate(u=>{const t=setInterval(()=>{const f=window.__native.listeners.notificationActionPerformed;if(f){clearInterval(t);f({notification:{data:{link:'chat:'+u}}})}},5)},A.uid);
ok(await B.p.waitForSelector('#cf',{timeout:20000}).then(()=>true,()=>false),'a notification that opened the app lands in that chat');
ok(await B.p.evaluate(()=>GlimpseFB.disablePush().then(()=>GlimpseFB.pushState()))==='off','turning notifications off');
d=await push();ok(d&&Array.isArray(d.ios)&&!d.ios.length&&await B.p.evaluate(()=>window.__native.calls.includes('deleteToken')),'iPhone code removed again');

// website-only things are gone
await B.p.goto('http://localhost:5050/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.waitForTimeout(500);
await B.p.click('.tabs [data-go=me]');await B.p.waitForTimeout(800);let t=await B.p.innerText('body');
ok(/You’re using the Glimpse app\./.test(t)&&!/Add to Home Screen|Install Glimpse/.test(t),'no "add to home screen" card in the app');
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector('#invite');t=await B.p.innerText('body');
ok(t.includes('https://example.test/glimpse/')&&!t.includes('localhost:5050'),'invite link is the website address');
ok(await B.p.$eval('#updbar',x=>x.hidden),'no update bar');

// Apple and Google sign-in go through the native sheet, then the usual Firebase sign-in
const C=await open('Cara');ok(await C.p.$('#aapple')&&await C.p.$('#agoogle'),'sign-in screen offers Apple and Google');await C.p.screenshot({path:SP+'ios2.png'});
await C.p.click('#aapple');await join(C,'Cara');ok(C.uid&&await C.p.evaluate(()=>window.__native.calls.includes('apple')&&GlimpseFB.email())==='cara@idp.example.com','Sign in with Apple: '+C.uid.slice(0,6));
const D=await open('Dan');await D.p.click('#agoogle');await join(D,'Dan');ok(D.uid&&D.uid!==C.uid&&await D.p.evaluate(()=>window.__native.calls.includes('google')&&GlimpseFB.email())==='dan@idp.example.com','Google sign-in: '+D.uid.slice(0,6));
log('errors:',JSON.stringify(errs,null,1));ok(!errs.length,'no page errors');log(fails?fails+' FAILED':'ALL PASSED');
await b.close();srv.close();process.exit(fails?1:0)})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);console.log(JSON.stringify(global.ERRS,null,1));for(const [i,p] of (global.PAGES||[]).entries()){await p.screenshot({path:SP+'crash'+i+'.png'}).catch(()=>{})}process.exit(1)});
