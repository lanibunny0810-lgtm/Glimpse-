const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5050);
const log=(...a)=>console.log(...a);let fails=0;const ok=(c,m)=>{log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const errs=[];global.ERRS=errs;global.PAGES=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:900},permissions:['camera','microphone']});const p=await ctx.newPage();PAGES.push(p);
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @@ '+String(e.stack).slice(0,300)));p.on('console',m=>{if(/^DBG/.test(m.text()))console.log(name,m.text())});p.on('console',m=>{if(m.type()==='error'&&!/404|favicon|ERR_|Failed to load resource/.test(m.text()))errs.push(name+' console: '+m.text())});
  await p.goto('http://localhost:5050/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice@example.com'),B=await person('Bob','bob@example.com');
ok(A.uid&&B.uid&&A.uid!==B.uid,'two accounts signed up '+A.uid.slice(0,6)+' '+B.uid.slice(0,6));
ok(await A.p.evaluate(()=>!!navigator.serviceWorker.controller),'service worker controls the page');
await A.p.screenshot({path:SP+'sa1.png'});

// Bob follows Alice
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

// Alice: live camera photo with a filter
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-opencam=photo]');await A.p.waitForSelector('#camc');await A.p.waitForTimeout(1500);
await A.p.click('[data-camf=Sparkle]');await A.p.waitForTimeout(600);await A.p.screenshot({path:SP+'sa2.png'});
await A.p.click('#camshot');await A.p.waitForSelector('#big');ok(await A.p.$eval('[data-f=Sparkle]',x=>x.getAttribute('aria-pressed'))==='true','photo keeps the live filter in the editor');
await A.p.fill('#cap','hello from the camera');await A.p.click('#share');await A.p.waitForSelector('.post',{timeout:20000});await A.p.waitForTimeout(1500);

// Bob sees Alice's photo, served from Firestore chunks through the service worker
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.post img.shot',{timeout:20000});
await B.p.waitForFunction(()=>{const i=document.querySelector('.post img.shot');return i&&i.complete&&i.naturalWidth>0},null,{timeout:20000}).catch(()=>{});
ok(await B.p.$eval('.post img.shot',i=>i.naturalWidth)>0,'friend sees the photo (loaded from Firestore)');
await B.p.screenshot({path:SP+'sa3.png'});

// Alice: record a video with a live filter
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-opencam=video]');await A.p.waitForSelector('#camc');await A.p.waitForTimeout(1200);
await A.p.click('[data-camf=Hearts]');await A.p.click('#camshot');await A.p.waitForTimeout(2600);await A.p.screenshot({path:SP+'sa4.png'});await A.p.click('#camshot');
await A.p.waitForSelector('#vcan',{timeout:15000});await A.p.waitForTimeout(800);await A.p.click('[data-tray=e]');
const trl=await A.p.textContent('#trl');ok(/\d/.test(trl)&&!/Infinity|NaN/.test(trl),'recorded video has a real length: '+trl);
await A.p.click('#share');await A.p.waitForFunction(()=>document.querySelectorAll('.post').length>=2,null,{timeout:40000});
await B.p.waitForSelector('.post video.shot',{timeout:20000});
await B.p.waitForFunction(()=>{const v=document.querySelector('.post video.shot');return v&&v.readyState>=2},null,{timeout:20000}).catch(()=>{});
ok(await B.p.$eval('.post video.shot',v=>v.readyState)>=2,'friend can play the video');

// Alice -> Bob: text + mic voice message
await A.p.goto(`http://localhost:5050/`);await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await A.p.click('.tabs [data-go=friends]');await A.p.click(`.who[data-user="${B.uid}"]`);await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${B.uid}"]`);
await A.p.waitForSelector('#cf');ok(await A.p.evaluate(()=>{scrollTo(0,1e6);const b=document.querySelector('.composer').getBoundingClientRect().bottom;return Math.abs(b-innerHeight)<=2}),'chat message box sits at the bottom of the screen: '+await A.p.evaluate(()=>[Math.round(document.querySelector('.composer').getBoundingClientRect().bottom),innerHeight].join('/')));
await A.p.waitForSelector('#cf');await A.p.fill('#cf input[name], #cf input',`hi bob!`).catch(async()=>{await A.p.fill('#cf textarea','hi bob!')});await A.p.press('#cf input','Enter').catch(()=>{});
await A.p.waitForTimeout(500);await A.p.click('#micb');await A.p.waitForSelector('.recbar');await A.p.waitForTimeout(1800);await A.p.screenshot({path:SP+'sa5.png'});await A.p.click('#recsend');
await A.p.waitForSelector('.vn',{timeout:20000});ok(true,'voice message recorded with the mic and sent');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-chat="${A.uid}"]`);
await B.p.waitForSelector('.vn',{timeout:20000});ok((await B.p.textContent('#msgs')).includes('hi bob!'),'friend gets the text message');
const vsrc=await B.p.$eval('.vn .vplay',x=>x.dataset.src);const vbytes=await B.p.evaluate(async u=>{const r=await fetch(u);const bl=await r.blob();return bl.size+' '+bl.type},vsrc);
ok(/^\d{4,} audio/.test(vbytes),'friend can download the voice note: '+vbytes);await B.p.screenshot({path:SP+'sa6.png'});

// Carol can't read Alice<->Bob messages (security rules)
const C=await person('Carol','carol@example.com');
const peek=await C.p.evaluate(async([a,b])=>{const db=await window.claude.use('db');try{const s=await db.doc(`dms/${a}/to/${b}`).get();return 'READ '+JSON.stringify(s.data())}catch(e){return e.code}},[A.uid,B.uid]);
ok(peek==='permission_denied','stranger is blocked from reading DMs ('+peek+')');
const forge=await C.p.evaluate(async a=>{const db=await window.claude.use('db');try{await db.doc('people/'+a).set({name:'hacked'});return 'WROTE'}catch(e){return e.code}},A.uid);
ok(forge==='permission_denied','stranger is blocked from editing someone else’s profile ('+forge+')');

// Photo dump with music
await A.p.goto('http://localhost:5050/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.goto('http://localhost:5050/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await A.p.click('.tabs [data-go=create]');await A.p.setInputFiles('#mfiles',[__dirname+'/fixtures/face.jpg',__dirname+'/fixtures/c0.png',__dirname+'/fixtures/feed.png']);await A.p.waitForSelector('#mtrack img');
await A.p.click('[data-tray=m]');await A.p.click('[data-tune=bubble]');await A.p.waitForTimeout(2500);await A.p.click('#share');
await A.p.waitForFunction(()=>document.querySelectorAll('.post').length>=3,null,{timeout:40000});
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.car .track img',{timeout:20000});await B.p.waitForTimeout(1500);
ok(await B.p.$eval('.car .track img',i=>i.naturalWidth)>0,'friend sees the photo dump');
await B.p.click('.car .snd');await B.p.waitForTimeout(1200);ok((await B.p.getAttribute('.car .snd','aria-label'))==='Turn music off','photo dump song plays');
await B.p.screenshot({path:SP+'sa7.png'});

// Offline: app shell loads with the network off
await B.ctx.setOffline(true);await B.p.reload().catch(()=>{});await B.p.waitForTimeout(2500);
ok(await B.p.$('.logo')!==null,'app opens offline');await B.ctx.setOffline(false);

// profile app card + sign out
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#signout');await A.p.screenshot({path:SP+'sa8.png',fullPage:true});
await A.p.click('#signout');await A.p.click('#signout');await A.p.waitForSelector('#auf',{timeout:20000});ok(true,'sign out returns to the sign-in screen');
await A.p.click('[data-amode=in]');await A.p.fill('#auf [name=email]','alice@example.com');await A.p.fill('#auf [name=pw]','wrongpass');await A.p.click('#auf .btn');
await A.p.waitForSelector('.aerr',{timeout:10000});ok(true,'wrong password shows: '+await A.p.textContent('.aerr'));
await A.p.fill('#auf [name=pw]','sunshine123');await A.p.click('#auf .btn');await A.p.waitForSelector('.post',{timeout:20000});ok((await A.p.$$('.post')).length>=3,'signing back in shows the posts again');
log('errors:',JSON.stringify(errs,null,1));log(fails?fails+' FAILED':'ALL PASSED');
await b.close();srv.close();process.exit(fails?1:0)})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);console.log(JSON.stringify(global.ERRS,null,1));for(const [i,p] of (global.PAGES||[]).entries()){await p.screenshot({path:SP+'crash'+i+'.png'}).catch(()=>{});console.log('page',i,(await p.evaluate(()=>'TOAST['+document.querySelector('#toast').textContent+'] '+document.querySelector('#main').innerText.slice(0,120)).catch(()=>'?')))}process.exit(1)});
