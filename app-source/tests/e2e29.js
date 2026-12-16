// Batch A: edit messages, view-once photos, chat search, pin/mute, games.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5078);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5078/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice29@example.com'),B=await person('Bob','bob29@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const openDM=async(X,o)=>{if(await X.p.$('.chead .back'))await X.p.click('.chead .back');else await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector(`[data-chat="${o}"]`,{timeout:10000});await X.p.click(`[data-chat="${o}"]`);await X.p.waitForSelector('#cf input')};
const toChats=async X=>{if(await X.p.$('.chead .back'))await X.p.click('.chead .back');else await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector('#clist,.empty',{timeout:10000})};
const send=async(X,t)=>{await X.p.fill('#cf input',t);await X.p.press('#cf input','Enter')};
const msgsHas=(X,re,ms=15000)=>X.p.waitForFunction(r=>new RegExp(r).test((document.querySelector('#msgs')||{}).textContent||''),re,{timeout:ms});
const doc=(X,path)=>X.p.evaluate(async p=>{const db=await window.claude.use('db');const s=await db.doc(p).get();return s.exists?s.data():null},path);
globalThis.PG=[A.p,B.p];await openDM(A,B.uid);await openDM(B,A.uid);
// ---- edit
await send(A,'pizza tonight?');await msgsHas(B,'pizza tonight');
await A.p.evaluate(()=>{[...document.querySelectorAll('#msgs .bub.me')].pop().click()});await A.p.click('.mact [data-edit]');await A.p.waitForSelector('#ebar');
ok(await A.p.inputValue('#cf input')==='pizza tonight?','Edit puts your message back in the box');
await A.p.fill('#cf input','tacos tonight?');await A.p.press('#cf input','Enter');
await msgsHas(B,'tacos tonight\\?edited');ok(!(await B.p.textContent('#msgs')).includes('pizza'),'friend sees the edited text marked “edited”');
ok(!(await A.p.$('#ebar')),'edit bar goes away after saving');
await B.p.evaluate(()=>{[...document.querySelectorAll('#msgs .bub:not(.me)')].pop().click()});await B.p.waitForSelector('.mact');
ok(!(await B.p.$('.mact [data-edit]')),'you can’t edit someone else’s message');
await B.p.evaluate(()=>{[...document.querySelectorAll('#msgs .bub:not(.me)')].pop().click()});
// ---- view-once photo
await A.p.setInputFiles('#cpfile',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#phsheet');await A.p.screenshot({path:SP+'vo-sheet.png'});
await A.p.click('[data-phs=once]');await toastHas(A,'Photo sent');
await B.p.waitForSelector('#msgs [data-vo]',{timeout:20000});ok(!(await B.p.$('#msgs img.mphoto')),'view-once photo is hidden until tapped');
await B.p.click('#msgs [data-vo]');await B.p.waitForSelector('.vom img');
await B.p.waitForFunction(()=>{const i=document.querySelector('.vom img');return i.complete&&i.naturalWidth>0},null,{timeout:15000});ok(true,'tapping shows the photo');
await B.p.click('.vom');await B.p.waitForFunction(()=>!document.querySelector('#msgs [data-vo]'),null,{timeout:8000});await msgsHas(B,'Opened');ok(true,'after closing it says Opened and can’t be reopened');
await msgsHas(A,'Opened',20000);ok(true,'sender sees it was opened');
await A.p.waitForFunction(async([a,b])=>{const db=await window.claude.use('db');const d=(await db.doc(`dms/${a}/to/${b}`).get()).data();return d.m.some(m=>m.vo&&m.vg&&!m.p)},[A.uid,B.uid],{timeout:15000});
ok(true,'the picture is deleted once it has been opened');
await B.p.reload();await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await openDM(B,A.uid);await msgsHas(B,'Opened');ok(!(await B.p.$('#msgs [data-vo]')),'still opened after reloading');
// ---- games
await A.p.click('[data-cmenu]');await A.p.click('#gmopen');await A.p.click('[data-gstart=ttt]');
await B.p.waitForSelector('#msgs .ttt',{timeout:15000});ok(await B.p.$eval('[data-gmv$="|4"]',e=>e.disabled),'friend waits for the starter’s turn');
const mv=async(X,i)=>{await X.p.waitForSelector(`#msgs [data-gmv$="|${i}"]:not([disabled])`,{timeout:15000});await X.p.click(`#msgs [data-gmv$="|${i}"]`)};
await mv(A,0);await mv(B,3);await mv(A,1);await mv(B,4);await mv(A,2);
await A.p.waitForFunction(()=>/You win/.test(document.querySelector('#msgs .ttt').parentNode.textContent),null,{timeout:15000});
await B.p.waitForFunction(()=>/Alice wins/.test(document.querySelector('#msgs .ttt').parentNode.textContent),null,{timeout:15000});ok(true,'tic-tac-toe plays out and both see who won');
ok(await B.p.$$eval('#msgs [data-gmv]:not([disabled])',x=>x.length)===0,'board locks when the game is over');
ok(await B.p.$$eval('#msgs .bub.gamem',x=>x.length)===1,'moves are not shown as separate bubbles');
await B.p.screenshot({path:SP+'game-ttt.png'});
await B.p.click('[data-cmenu]');await B.p.click('#gmopen');await B.p.click('[data-gstart=rps]');
await A.p.waitForSelector('#msgs .rps',{timeout:15000});
await B.p.waitForSelector('#msgs .rps');await B.p.click('#msgs [data-gmp$="|r"]');
await A.p.waitForFunction(()=>/Bob picked/.test([...document.querySelectorAll('#msgs .game')].pop().textContent),null,{timeout:15000});ok(true,'friend’s pick stays secret until you pick');
await A.p.click('#msgs [data-gmp$="|p"]');
await A.p.waitForFunction(()=>/You win/.test([...document.querySelectorAll('#msgs .game')].pop().textContent),null,{timeout:15000});
await B.p.waitForFunction(()=>/Alice wins/.test([...document.querySelectorAll('#msgs .game')].pop().textContent),null,{timeout:15000});ok(true,'rock, paper, scissors result for both');
// ---- search
await toChats(A);await A.p.fill('#csearch','tacos');
await A.p.waitForSelector('#csres [data-csr]',{timeout:15000});ok(await A.p.$eval('#clist',e=>e.hidden),'searching hides the chat list and shows matches');
await A.p.screenshot({path:SP+'chat-search.png'});
await A.p.click('#csres [data-csr]');await A.p.waitForSelector('#msgs .flash',{timeout:10000});ok(true,'tapping a result jumps to that message');
await toChats(A);await A.p.fill('#csearch','zzqqxx');await A.p.waitForFunction(()=>/No messages with/.test(document.querySelector('#csres').textContent),null,{timeout:10000});ok(true,'no results message');
await A.p.fill('#csearch','');await A.p.waitForFunction(()=>!document.querySelector('#clist').hidden,null,{timeout:5000});ok(true,'clearing the search brings the list back');
// ---- pin and mute
const C=await person('Cara','cara29@example.com');
await toChats(A);await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${C.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${C.uid}"]`);
await C.p.click('.tabs [data-go=friends]');await C.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await C.p.click(`[data-follow="${A.uid}"]`);await C.p.waitForTimeout(800);
await openDM(A,B.uid);await A.p.click('[data-cmenu]');await A.p.click('[data-cm^="pin|"]');await toastHas(A,'Pinned');
await A.p.click('[data-cmenu]');await A.p.click('[data-cm^="mute|"]');await toastHas(A,'Muted');
await openDM(A,C.uid);await send(A,'hi cara');await A.p.waitForTimeout(800);
await toChats(A);await A.p.waitForSelector('#clist .thread');
const order=await A.p.$$eval('#clist .thread[data-chat]',x=>x.map(t=>t.dataset.chat));ok(order[0]===B.uid&&order.includes(C.uid),'pinned chat stays on top '+JSON.stringify(order));
const row=await A.p.textContent(`#clist [data-chat="${B.uid}"]`);ok(row.includes('📌')&&row.includes('🔕'),'pin and mute icons show');
const sd=await doc(A,`rposts/${A.uid}/to/${A.uid}`);ok(sd.cp[0]==='dm:'+B.uid&&sd.mu.includes('dm:'+B.uid),'saved privately in your settings');
await A.p.screenshot({path:SP+'chat-pins.png'});
await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector('#clist .chi',{timeout:15000});ok(true,'pins stay after reloading');
await openDM(A,B.uid);await A.p.click('[data-cmenu]');await A.p.click('[data-cm^="mute|"]');await toastHas(A,'back on');
await A.p.waitForFunction(async([a,b])=>{const db=await window.claude.use('db');return!(await db.doc(`rposts/${a}/to/${a}`).get()).data().mu.includes('dm:'+b)},[A.uid,B.uid],{timeout:10000});ok(true,'unmute');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{});await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});console.log('RAF',await Promise.all(PG.map(p=>p.evaluate(()=>new Promise(r=>{requestAnimationFrame(()=>r('ok'));setTimeout(()=>r('stuck'),2000)})).catch(e=>e.message))));console.log('MUT',await PG[0].evaluate(()=>new Promise(r=>{let n=0,ids={};const o=new MutationObserver(ms=>ms.forEach(m=>{n++;const k=(m.target.id||m.target.className||m.target.nodeName)+'';ids[k]=(ids[k]||0)+1}));o.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});setTimeout(()=>{o.disconnect();r(n+' '+JSON.stringify(ids).slice(0,500)+' y='+scrollY)},1000)})).catch(e=>e.message));console.log('MODALS',await PG[1].evaluate(()=>[...document.querySelectorAll('.modal')].map(m=>m.id+':'+m.getBoundingClientRect().height).join(',')).catch(()=>{}))}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
