// Streak badges: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5072);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5072/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice23@example.com'),B=await person('Bob','bob23@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const seed=async(X,patch)=>{await X.p.evaluate(async([me,patch])=>{const t=Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);const db=await window.claude.use('db');
  const d=(await db.doc('people/'+me).get()).data();for(const [k,v] of Object.entries(patch))d[k]=k==='streak'?Object.fromEntries(Object.entries(v).map(([o,[a,b]])=>[o,[t+a,t+b]])):v;await db.doc('people/'+me).set(d)},[X.uid,patch]);await X.p.waitForTimeout(400)};
const reopen=async X=>{await X.p.reload();await X.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await X.p.waitForTimeout(1200)};
// a brand-new person: everything locked
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('.sboard');
ok((await B.p.$$('.bshelf .bdg')).length===8&&(await B.p.$$('.bshelf .bdg.got')).length===0,'8 badges to earn, all locked at first');
ok(!(await B.p.$('.phead .sbadge')),'no badge on your profile yet');
// Alice: a 105-day streak with Bob
await A.p.click('.tabs [data-go=chats]');await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','hi');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(1200);
await seed(A,{streak:{[B.uid]:[-104,0]},stbest:{[B.uid]:105}});await seed(B,{streak:{[A.uid]:[-104,0]}});
await reopen(A);await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.bshelf');
ok((await A.p.$$('.bshelf .bdg.got')).length===6,'6 badges unlocked at 105 days (up to 💯 100 Days)');
const locked=await A.p.$$eval('.bshelf .bdg:not(.got) small',x=>x.map(e=>e.textContent));ok(JSON.stringify(locked)===JSON.stringify(['95 to go','260 to go']),'locked badges say how many days to go: '+locked);
ok((await A.p.textContent('.phead .sbadge')).includes('💯')&&(await A.p.textContent('.phead .sbadge')).includes('100 Days'),'top badge shows on your profile');
await A.p.waitForFunction(()=>/New badge unlocked: 💯 100 Days!/.test(document.querySelector('#toast').textContent),null,{timeout:6000});ok(true,'“New badge unlocked” celebration');
await A.p.waitForTimeout(500);await A.p.$eval('.bshelf',e=>e.scrollIntoView({block:'center'}));await A.p.waitForTimeout(300);await A.p.screenshot({path:SP+'badges.png'});
await A.p.click('.tabs [data-go=chats]');await A.p.waitForTimeout(400);
ok((await A.p.textContent(`.thread[data-chat="${B.uid}"] .strk`)).startsWith('🔥105💯'),'100+ day streaks get a 💯');
await reopen(A);await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.bshelf');await A.p.waitForTimeout(3500);
ok(!/New badge/.test(await A.p.textContent('#toast'))||!(await A.p.evaluate(()=>document.querySelector('#toast').classList.contains('on'))),'celebration only once');
await reopen(B);await B.p.click('.tabs [data-go=friends]');await B.p.click(`[data-user="${A.uid}"]`);await B.p.waitForSelector('.phead');
ok((await B.p.textContent('.phead .sbadge')).includes('100 Days'),'friends can see your top badge');
await B.p.screenshot({path:SP+'badge-profile.png',clip:{x:0,y:60,width:420,height:220}});
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
