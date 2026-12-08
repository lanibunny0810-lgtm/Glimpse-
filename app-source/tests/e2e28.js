// Group calls: start, join, three-way connection, leave, card state.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5077);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5077/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice28@example.com'),B=await person('Bob','bob28@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
const C=await person('Cara','cara28@example.com');
for(const [X,Y] of [[C,A],[A,C],[C,B],[B,C]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Call crew');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');
await A.p.waitForSelector('#ghead',{timeout:10000});
for(const X of [B,C]){await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector('[data-group]',{timeout:15000});await X.p.click('[data-group]');await X.p.waitForSelector('#ghead')}
ok(!!(await A.p.$('#ghead [data-gcall=a]'))&&!!(await A.p.$('#ghead [data-gcall=v]')),'group chat has voice and video call buttons');
await A.p.click('#ghead [data-gcall=v]');await A.p.waitForSelector('#gcui');ok(true,'starting a call opens the call screen');
await A.p.waitForFunction(()=>/Waiting for others/.test(document.querySelector('#gcst').textContent),null,{timeout:15000});ok(true,'alone in the call: waiting for others');
await B.p.waitForSelector('#msgs [data-gjoin]',{timeout:15000});ok(true,'call card with Join appears in the group');
await B.p.click('#msgs [data-gjoin]');await B.p.waitForSelector('#gcui');
const live=(X,n,ms=30000)=>X.p.waitForFunction(n=>document.querySelectorAll('#gcgrid .gtile:not(:first-child).on').length>=n&&[...document.querySelectorAll('#gcgrid .gtile')].length===n+1,n,{timeout:ms});
const playing=(X)=>X.p.evaluate(()=>[...document.querySelectorAll('#gcgrid video:not(#gv-me)')].map(v=>!!v.srcObject&&v.srcObject.getTracks().length));
await live(A,1);await live(B,1);ok(true,'two people connect');
await C.p.click('#msgs [data-gjoin]');await C.p.waitForSelector('#gcui');
await live(A,2);await live(B,2);await live(C,2);ok(true,'third person connects to both others');
const pa=await playing(A);ok(pa.length===2&&pa.every(n=>n>=2),'Alice receives video and sound from both: '+JSON.stringify(pa));
ok(/3 in the call/.test(await A.p.textContent('#gcst')),'call screen counts 3 people');
await A.p.screenshot({path:SP+'group-call.png'});
await B.p.click('[data-gc=mute]');ok(await B.p.evaluate(()=>!!document.querySelector('[data-gc=mute].on')),'mute works');
await C.p.click('[data-gc=leave]');await C.p.waitForFunction(()=>!document.querySelector('#gcui'));ok(true,'leaving closes the call screen');
await A.p.waitForFunction(()=>document.querySelectorAll('#gcgrid .gtile').length===2,null,{timeout:15000});ok(true,'others see you leave');
await B.p.waitForFunction(()=>document.querySelectorAll('#gcgrid .gtile').length===2,null,{timeout:15000});
await C.p.waitForFunction(()=>/2 in the call/.test(document.querySelector('#msgs .callc').textContent),null,{timeout:15000});ok(true,'call card shows how many are still in the call');
// rejoin
await C.p.click('#msgs [data-gjoin]');await live(A,2);await live(C,2);ok(true,'you can rejoin');
// 1:1 call while in a group call says busy
await A.p.click('[data-gc=leave]');await B.p.click('[data-gc=leave]');await C.p.click('[data-gc=leave]');
await A.p.waitForTimeout(1500);
const gdoc=await A.p.evaluate(async([me,k])=>{const db=await window.claude.use('db');return(await db.doc(`gmsg/${me}/g/${k}`).get()).data().gcall},[A.uid,await A.p.evaluate(()=>document.querySelector('#msgs').dataset.with)]);
ok(gdoc===null,'leaving clears your “in call” mark');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
