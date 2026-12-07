// Streak leaderboard: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5071);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5071/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice22@example.com'),B=await person('Bob','bob22@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const C=await person('Cara','cara22@example.com');
await C.p.click('.tabs [data-go=friends]');await C.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await C.p.click(`[data-follow="${A.uid}"]`);
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${C.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${C.uid}"]`);await A.p.waitForTimeout(1000);
const seed=async(X,map)=>{await X.p.evaluate(async([me,map])=>{const t=Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);const db=await window.claude.use('db');
  const d=(await db.doc('people/'+me).get()).data();d.streak={};for(const [o,[a,b]] of Object.entries(map))d.streak[o]=[t+a,t+b];await db.doc('people/'+me).set(d)},[X.uid,map]);await X.p.waitForTimeout(400)};
const reopen=async X=>{await X.p.reload();await X.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await X.p.waitForTimeout(1200)};
const lb=X=>X.p.$$eval('.sboard .srow',r=>r.map(x=>x.querySelector('.nm b').textContent+' '+x.querySelector('.strk').textContent));
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.phead');
ok((await A.p.textContent('.sboard')).includes('No streaks yet'),'leaderboard explains how to start a streak');
await seed(A,{[B.uid]:[-6,0],[C.uid]:[-2,-1]});await seed(B,{[A.uid]:[-6,0]});await seed(C,{[A.uid]:[-2,0]});
await reopen(A);await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.sboard .srow');
const rows=await lb(A);ok(JSON.stringify(rows)===JSON.stringify(['Bob 🔥7','Cara 🔥2⏳']),'friends ranked by streak: '+JSON.stringify(rows));
ok((await A.p.textContent('.sboard .srow .rank'))==='🥇','top streak gets a gold medal');
ok((await A.p.textContent('.sboard li:nth-child(2) small'))==='Message them today!','reminds you who to message today');
ok((await A.p.textContent('.srec')).includes('🔥7')&&(await A.p.textContent('.srec')).includes('Bob'),'shows your record');
await A.p.$eval('.sboard',e=>e.scrollIntoView({block:'center'}));await A.p.waitForTimeout(300);await A.p.screenshot({path:SP+'streak-board.png'});
await A.p.click(`.sboard [data-chat="${C.uid}"]`);await A.p.waitForSelector('#cf input');ok(true,'tapping a friend opens your chat');
await A.p.fill('#cf input','streak saved!');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(1500);
const best=await A.p.evaluate(async([me,c])=>{const db=await window.claude.use('db');return((await db.doc('people/'+me).get()).data().stbest||{})[c]},[A.uid,C.uid]);
ok(best===3,'longest streak with Cara is remembered: '+best);
await A.p.click('.chead [data-go=chats]');await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.sboard .srow');
ok(JSON.stringify(await lb(A))===JSON.stringify(['Bob 🔥7','Cara 🔥3']),'after messaging, the ⏳ goes away');
await B.p.click('.tabs [data-go=friends]');await B.p.click(`[data-user="${A.uid}"]`).catch(()=>{});await B.p.waitForSelector('.phead');
ok(!(await B.p.$('.sboard')),'other people can’t see your leaderboard');
// record survives when a streak breaks
await seed(A,{[B.uid]:[-10,-4]});await reopen(A);await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.sboard');
ok((await A.p.$$('.sboard .srow')).length===0,'broken streaks leave the leaderboard');
ok((await A.p.textContent('.srec')).includes('🔥3'),'record still shows your best kept streak');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
