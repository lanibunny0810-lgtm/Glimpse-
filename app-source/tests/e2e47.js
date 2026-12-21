// Round 11: clips, watch page, channels, explore, customizing (vibes, colours, fonts, home, chat bubbles, sounds).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5095);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5095/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice47@example.com'),B=await person('Bob','bob47@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const FX=path.join(__dirname,'fixtures');
const send=async(X,t)=>{await X.p.fill('#cf input',t);await X.p.press('#cf input','Enter');await X.p.waitForTimeout(400)};
const bub=(X,t)=>X.p.waitForFunction(t=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes(t)),t,{timeout:30000});
const prof=async(X,Y)=>{await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-user="${Y.uid}"]`,{timeout:15000});await X.p.locator(`[data-user="${Y.uid}"]:visible`).first().click();await X.p.waitForTimeout(300)};
const LKs=X=>X.p.evaluate(()=>window.glimpseLook());
// ---- Alice posts a video
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-loop]');await A.p.waitForSelector('.loopm video');await A.p.waitForTimeout(800);await A.p.click('[data-loopgo]');
await A.p.waitForSelector('#vcan',{timeout:40000});await A.p.fill('#cap','My dance video\nWe practiced all week');await A.p.click('#share');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post')].some(p=>p.querySelector('video.shot')),null,{timeout:40000});ok(!!(await A.p.$('.post .wbtn')),'video posts get a Watch button');
// ---- Bob: clips
await B.p.click('.tabs [data-go=friends]');await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.xbar [data-clopen]');
await B.p.waitForFunction(()=>document.querySelector('.post video.shot'),null,{timeout:20000});
await B.p.click('.xbar [data-clopen]');await B.p.waitForSelector('#clm .clip');ok((await B.p.textContent('#clm .clinfo')).includes('My dance video'),'Clips shows the video with its title');
await B.p.waitForFunction(()=>{const v=document.querySelector('#clm video');return v&&!v.paused},null,{timeout:10000}).then(()=>ok(true,'the video on screen plays by itself'),()=>ok(false,'the video on screen plays by itself'));
await B.p.click('#clm [data-cllike]');await B.p.waitForSelector('#clm [data-cllike][aria-pressed=true]');ok((await B.p.textContent('#clm [data-cllike]')).includes('1'),'like from Clips');
await B.p.click('#clm .subb');await B.p.waitForSelector('#clm .subb[aria-pressed=true]');ok((await LKs(B)).subs.includes(A.uid),'subscribe from Clips');
// ---- watch page
await B.p.click('#clm [data-watch]');await B.p.waitForSelector('#wpm .wpv');ok((await B.p.textContent('#wpm .wpt')).includes('My dance video')&&(await B.p.textContent('#wpm .wpd')).includes('We practiced all week'),'watch page shows title and description');
ok((await B.p.textContent('#wpm .wpch')).includes('1 subscriber'),'watch page shows subscribers');
await B.p.click('#wpm [data-wl]');await B.p.waitForSelector('#wpm [data-wl][aria-pressed=true]',{timeout:10000});ok((await LKs(B)).wl.length===1,'saved to Watch later');
await B.p.click('#wpm [data-wpx]');await B.p.click('#clm [data-clx]');ok(!(await B.p.$('#clm'))&&!(await B.p.$('#wpm')),'watch page and Clips close');
await prof(A,B);await A.p.click('.tabs [data-go=me]');await A.p.waitForFunction(()=>document.querySelector('.chanr')&&document.querySelector('.chanr').textContent.includes('1 subscriber'),null,{timeout:15000});ok(true,'my channel shows 1 subscriber');
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('[data-watch]');ok((await B.p.textContent('#main')).includes('Watch later'),'Watch later list on my profile');
// ---- explore
await B.p.click('.tabs [data-go=feed]');await B.p.click('.xbar [data-exopen]');await B.p.waitForSelector('#exm .exg button',{timeout:10000});ok(true,'Explore shows posts');
await B.p.click('[data-ext=food]');await B.p.waitForSelector('#exgr .empty');ok(true,'topics filter posts');
await B.p.click('[data-ext=subs]');await B.p.waitForSelector('#exgr [data-watch]');ok(true,'Subscriptions shows videos from channels I follow');
await B.p.click('[data-ext=all]');await B.p.fill('#exq','zzz nothing');await B.p.waitForSelector('#exgr .empty');await B.p.fill('#exq','dance');await B.p.waitForSelector('#exgr [data-watch]');ok(true,'search in Explore');
await B.p.click('#exgr [data-watch]');await B.p.waitForSelector('#wpm .wpv');ok(true,'videos in Explore open the watch page');await B.p.keyboard.press('Escape');await B.p.keyboard.press('Escape');ok(!(await B.p.$('#exm')),'Escape closes');
// ---- customize: vibes, colours, fonts, home, chat bubbles, sounds
await A.p.click('[data-lkopen]');await A.p.waitForSelector('[data-vibe=midnight]');await A.p.click('[data-vibe=midnight]');await A.p.waitForTimeout(400);
let L=await LKs(A);ok(L.font==='rounded'&&L.acc==='#7b8cff'&&await A.p.evaluate(()=>document.documentElement.dataset.theme)==='dark','Midnight vibe sets colours, dark mode and font '+JSON.stringify(L));
await A.p.screenshot({path:SP+'e2e47-midnight.png'});
await A.p.click('[data-lkt=col]');await A.p.waitForSelector('#lkc');await A.p.click('[data-lkm=light]');
await A.p.evaluate(()=>{const f=document.querySelector('#lkc');f.bg.value='#fff0d6';f.acc.value='#ff7a59';f.sun.value='#c4f1be'});await A.p.click('#lkc button.btn:not(.alt)');await A.p.waitForTimeout(400);
L=await LKs(A);ok(L.acc==='#ff7a59'&&L.look.c.bg==='#fff0d6'&&await A.p.evaluate(()=>document.documentElement.dataset.theme)==='light','my own colours');
await A.p.click('[data-lkt=font]');await A.p.click('[data-lkf=serif]');await A.p.click('[data-lks=round]');await A.p.click('[data-lkp=hearts]');await A.p.waitForTimeout(300);
ok(await A.p.evaluate(()=>{const d=document.documentElement.dataset;return d.font==='serif'&&d.shape==='round'&&d.pat==='hearts'}),'font, corners and pattern');
ok((await A.p.evaluate(()=>getComputedStyle(document.body).fontFamily)).includes('Georgia'),'the font really changes');
await A.p.click('[data-lkt=home]');await A.p.uncheck('[data-hk=sp]');await A.p.click('[data-hup=dq]');await A.p.selectOption('#lktab','chats');await A.p.waitForTimeout(300);
L=await LKs(A);ok(L.look.h.x.includes('sp')&&L.look.h.t==='chats'&&L.look.h.o.indexOf('dq')<L.look.h.o.indexOf('otd'),'home layout saved');
await A.p.click('.tabs [data-go=feed]');await A.p.waitForTimeout(300);ok(!(await A.p.$('.spfeed')),'hidden card is gone from Home');
await A.p.click('.tabs [data-go=me]');await A.p.click('[data-lkt=chat]');await A.p.waitForSelector(`[data-bc="${B.uid}"]`,{timeout:5000}).catch(()=>{});
if(!(await A.p.$(`[data-bc="${B.uid}"]`))){await A.p.click('.tabs [data-go=friends]');await A.p.click(`.who[data-user="${B.uid}"]`);await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','hi');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(500);await A.p.click('.chead .back');await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector(`[data-bc="${B.uid}"]`)}
await A.p.click('[data-lkb=pill]');await A.p.evaluate(id=>{const i=document.querySelector(`[data-bc="${id}"]`);i.value='#33aa77';i.dispatchEvent(new Event('change',{bubbles:true}))},B.uid);await A.p.click('[data-lksnd=chime]');await A.p.waitForTimeout(300);
L=await LKs(A);ok(L.look.b==='pill'&&L.look.bc[B.uid]==='#33aa77'&&L.look.snd==='chime','bubble style, per-chat colour and sound saved');
await A.p.click('.tabs [data-go=chats]');await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#msgs .bub.me',{timeout:10000});
ok(await A.p.evaluate(()=>getComputedStyle(document.querySelector('#msgs .bub.me')).backgroundColor)==='rgb(51, 170, 119)','my bubbles use the chat colour');
ok(await A.p.evaluate(()=>getComputedStyle(document.querySelector('#msgs .bub')).borderRadius)==='26px','pill bubbles');
await A.p.screenshot({path:SP+'e2e47-chat.png'});
await A.p.click('.chead .back');await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForTimeout(1500);
ok(await A.p.evaluate(()=>document.querySelector('.tabs [aria-current=true]').dataset.go)==='chats','Glimpse opens on the tab I picked');
ok((await LKs(A)).font==='serif','look stays after reopening');
await A.p.click('.tabs [data-go=me]');await A.p.screenshot({path:SP+'e2e47-look.png'});
ok(errs.length===0,'no page errors '+errs.join(' | '));
await b.close();srv.close();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
