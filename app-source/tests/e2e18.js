// In-app calls: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5067);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5067/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice18@example.com'),B=await person('Bob','bob18@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const vis=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s);return!!e&&!e.hidden&&getComputedStyle(e).display!=='none'},sel);
const st=p=>p.evaluate(()=>{const e=document.querySelector('#cst');return e?e.textContent:''});
const waitSt=(p,re,ms=20000)=>p.waitForFunction(r=>{const e=document.querySelector('#callui');const s=document.querySelector('#cst');return e&&!e.hidden&&s&&new RegExp(r).test(s.textContent)},re.source,{timeout:ms});
const gone=(p,ms=8000)=>p.waitForFunction(()=>{const e=document.querySelector('#callui');return!e||e.hidden},null,{timeout:ms});
await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:10000}).catch(()=>{});
if(await A.p.$(`[data-chat="${B.uid}"]`))await A.p.click(`[data-chat="${B.uid}"]`);else{await A.p.click('.tabs [data-go=friends]');await A.p.click(`[data-user="${B.uid}"]`);await A.p.click('[data-msg]')}
await A.p.waitForSelector('.chead [data-call=v]',{timeout:10000});
ok(!!(await A.p.$('.chead [data-call=a]'))&&!!(await A.p.$('.chead [data-call=v]')),'chat has a voice call and a video call button');
await A.p.screenshot({path:SP+'call-header.png',clip:{x:0,y:0,width:420,height:120}});
await B.p.click('.tabs [data-go=feed]');
// 1) video call, answered
await A.p.click('.chead [data-call=v]');
await waitSt(A.p,/Ringing/);ok(true,'caller sees “Ringing…”');
await B.p.waitForSelector('#callui.ringing',{timeout:15000});
ok((await st(B.p))==='Incoming video call'&&(await B.p.$eval('#cname',e=>e.textContent))==='Alice','friend gets a ringing screen: “Incoming video call” from Alice');
ok(!!(await B.p.$('[data-rtc=yes]'))&&!!(await B.p.$('[data-rtc=no]')),'ringing screen has Answer and Decline');
await B.p.screenshot({path:SP+'call-ringing.png'});await A.p.screenshot({path:SP+'call-calling.png'});
await B.p.click('[data-rtc=yes]');
await waitSt(A.p,/^\d+:\d\d$/);await waitSt(B.p,/^\d+:\d\d$/);ok(true,'call connects on both phones (timer running)');
await A.p.waitForFunction(()=>document.querySelector('#rv').videoWidth>0,null,{timeout:15000});await B.p.waitForFunction(()=>document.querySelector('#rv').videoWidth>0,null,{timeout:15000});
ok(true,'each person sees the other’s video');
ok(await A.p.evaluate(()=>{const v=document.querySelector('#rv');return v.srcObject&&v.srcObject.getAudioTracks().length===1}),'sound comes through too');
ok(await vis(A.p,'#lv'),'your own little camera preview shows');
await A.p.waitForTimeout(2200);await A.p.screenshot({path:SP+'call-live-a.png'});await B.p.screenshot({path:SP+'call-live-b.png'});
await A.p.click('[data-rtc=mute]');ok((await A.p.getAttribute('[data-rtc=mute]','aria-label'))==='Unmute','mute button works');
await A.p.click('[data-rtc=cam]');ok(await A.p.evaluate(()=>!document.querySelector('#callui').classList.contains('me')),'camera off hides your preview');
await A.p.click('[data-rtc=cam]');await A.p.click('[data-rtc=mute]');
await B.p.click('[data-rtc=end]');await gone(B.p);await waitSt(A.p,/Call ended/,8000).catch(()=>{});await gone(A.p);ok(true,'hanging up ends the call for both');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.bub')].some(b=>/📞 Video call · \d+:\d\d/.test(b.textContent)),null,{timeout:10000});ok(true,'chat shows “📞 Video call · m:ss”');
// 2) voice call, declined
await A.p.click('.chead [data-call=a]');await B.p.waitForSelector('#callui.ringing',{timeout:15000});
ok((await st(B.p))==='Incoming voice call','voice call rings as “Incoming voice call”');
ok(!(await vis(B.p,'#lv')),'voice call doesn’t show a camera');
await B.p.click('[data-rtc=no]');await waitSt(A.p,/Declined/,10000);ok(true,'caller sees “Declined”');
await gone(B.p,3000);ok(true,'declining closes the ringing screen');await gone(A.p);
await A.p.waitForFunction(()=>[...document.querySelectorAll('.bub')].some(b=>b.textContent.includes('📞 Missed voice call')),null,{timeout:10000});ok(true,'chat shows “📞 Missed voice call”');
// 3) caller hangs up while it's still ringing
await A.p.click('.chead [data-call=v]');await B.p.waitForSelector('#callui.ringing',{timeout:15000});await A.p.waitForTimeout(500);
await A.p.click('[data-rtc=end]');await B.p.waitForFunction(()=>{const e=document.querySelector('#callui');return!e||e.hidden||!e.classList.contains('ringing')},null,{timeout:8000});ok(true,'ringing stops when the caller hangs up');
await gone(A.p);await gone(B.p);
// 4) privacy: you can't pretend to be someone else in a call
const fake=await B.p.evaluate(async a=>{const db=await window.claude.use('db');try{await db.doc(`rtc/someone/from/${a}`).set({id:'x',st:'ring',t:Date.now()});return'written'}catch(e){return e.code||String(e)}},A.uid);
ok(/permission/.test(fake),'can’t ring someone pretending to be a friend: '+fake);
// 5) after a reload, an old call doesn't ring again
await B.p.reload();await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.waitForTimeout(2500);
ok(!(await vis(B.p,'#callui')),'old calls don’t ring again after reopening the app');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
