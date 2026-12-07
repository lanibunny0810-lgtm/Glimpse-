// Streaks: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5070);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5070/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice21@example.com'),B=await person('Bob','bob21@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


// give each person a run of days messaging the other (today = t), straight in the database, then reopen the app
const seed=async(X,o,a,b)=>{await X.p.evaluate(async([me,o,a,b])=>{const t=Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);const db=await window.claude.use('db');
  const d=(await db.doc('people/'+me).get()).data();d.streak={[o]:[t+a,t+b]};await db.doc('people/'+me).set(d)},[X.uid,o,a,b]);await X.p.waitForTimeout(500)};
const reopen=async X=>{await X.p.reload();await X.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await X.p.waitForTimeout(1200)};
const chats=async X=>{await X.p.click('.tabs [data-go=chats]');await X.p.waitForTimeout(500)};
const tag=(X,o)=>X.p.evaluate(o=>{const r=document.querySelector(`.thread[data-chat="${o}"] .strk`);return r?r.textContent:''},o);
// start a chat so it shows in the list
await A.p.click('.tabs [data-go=chats]');await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','hi');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(1500);
await seed(A,B.uid,-6,-1);await seed(B,A.uid,-6,0);
await reopen(A);await reopen(B);
await chats(A);
ok(!!(await A.p.$(`.thread[data-chat="${B.uid}"]`)),'chat with Bob is in the list');
ok((await tag(A,B.uid))==='🔥6⏳','streak shows 🔥6 with ⏳ when you haven’t messaged today: '+(await tag(A,B.uid)));
ok((await A.p.getAttribute(`.thread[data-chat="${B.uid}"] .strk`,'title'))==='Send a message today to keep your streak!','hint says to message today');
await A.p.screenshot({path:SP+'streak-list.png',clip:{x:0,y:0,width:420,height:330}});
await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');
await A.p.fill('#cf input','keeping our streak!');await A.p.press('#cf input','Enter');
await A.p.waitForFunction(()=>{const s=document.querySelector('#cstk');return s&&s.textContent==='🔥7'},null,{timeout:8000});ok(true,'sending a message grows the streak to 🔥7');
await A.p.waitForFunction(()=>/7-day streak with Bob/.test(document.querySelector('#toast').textContent),null,{timeout:5000});ok(true,'7-day milestone celebration');
await A.p.waitForTimeout(600);await A.p.screenshot({path:SP+'streak-chat.png'});
await B.p.waitForTimeout(1500);await chats(B);ok((await tag(B,A.uid))==='🔥7','friend sees 🔥7 too: '+(await tag(B,A.uid)));
await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#cf input');await B.p.click('.chead .who');await B.p.waitForSelector('.phead');
ok((await B.p.textContent('.phead .strk')).includes('7-day streak'),'profile shows “7-day streak”');
// milestone only once
await reopen(A);await chats(A);await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');await A.p.waitForTimeout(800);
ok(!/streak with/.test(await A.p.textContent('#toast'))||!(await A.p.evaluate(()=>document.querySelector('#toast').classList.contains('on'))),'celebration isn’t repeated');
// a broken streak disappears
await seed(A,B.uid,-10,-3);await seed(B,A.uid,-10,-3);await reopen(A);await chats(A);
ok((await tag(A,B.uid))==='','a missed day ends the streak');
// one day isn't a streak yet
await seed(A,B.uid,0,0);await seed(B,A.uid,0,0);await reopen(A);await chats(A);ok((await tag(A,B.uid))==='','one day isn’t a streak yet');
await seed(A,B.uid,-1,0);await seed(B,A.uid,-1,0);await reopen(A);await chats(A);ok((await tag(A,B.uid))==='🔥2','two days in a row starts a 🔥2 streak');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
