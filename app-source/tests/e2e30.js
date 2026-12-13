// Chat games (would you rather, tic-tac-toe), game streaks and the daily question.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5077);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch();const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5077/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice30@example.com'),B=await person('Bob','bob30@example.com'),C=await person('Cara','cara30@example.com');
for(const [X,Y] of [[A,B],[B,A],[C,A],[A,C],[C,B],[B,C]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Game night');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');
await A.p.waitForSelector('#ghead',{timeout:10000});
for(const X of [B,C]){await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector('[data-group]',{timeout:15000});await X.p.click('[data-group]');await X.p.waitForSelector('#ghead')}
const all=[A,B,C],by=u=>all.find(X=>X.uid===u);
const lastCard=X=>X.p.evaluate(()=>{const c=[...document.querySelectorAll('#msgs .gmc')].pop();return c?c.textContent:''});
// ---- group: tic-tac-toe, anyone can join as ◯
await A.p.click('#ghead [data-todgo]');await A.p.waitForSelector('#todsh [data-gmgo=xo]');ok(true,'game sheet lists more games');
await A.p.click('#todsh [data-gmgo=xo]');await A.p.waitForSelector('#msgs .xob button:not(:disabled)',{timeout:10000});ok(true,'starter (✕) can move first');
await A.p.click('#msgs .xob button[data-xo$="|0"]');
await B.p.waitForFunction(()=>/Your turn/.test(([...document.querySelectorAll('#msgs .gmc')].pop()||{}).textContent||''),null,{timeout:15000});ok(true,'group: anyone else can take ◯');
ok(/Anyone can play/.test(await lastCard(A)),'starter sees “Anyone can play ◯”');
await B.p.click('#msgs .xob button[data-xo$="|4"]');
await C.p.waitForFunction(()=>/Waiting for/.test(([...document.querySelectorAll('#msgs .gmc')].pop()||{}).textContent||''),null,{timeout:15000});
ok(!(await C.p.$('#msgs .xob button:not(:disabled)')),'after Bob takes ◯, Cara can’t move');
const mv=async(X,i)=>{await X.p.waitForSelector(`#msgs .xob button[data-xo$="|${i}"]:not(:disabled)`,{timeout:15000});await X.p.click(`#msgs .xob button[data-xo$="|${i}"]`)};
await mv(A,1);await mv(B,8);await mv(A,2);
await B.p.waitForFunction(()=>/wins!/.test(([...document.querySelectorAll('#msgs .gmc')].pop()||{}).textContent||''),null,{timeout:15000});ok(true,'win detected for everyone');
ok((await A.p.$$('#msgs .xob')).length===1,'only the newest board is shown: '+(await A.p.$$('#msgs .xob')).length);
ok(/You win/.test(await lastCard(A)),'winner sees “You win”');ok(!!(await A.p.$('#msgs .gmc [data-gmgo=xo]')),'Rematch button');
await A.p.screenshot({path:SP+'xo-group.png'});
// ---- 1:1: would you rather + game streak
await A.p.click('#ghead .back');await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('.chead [data-todgo]');
await B.p.click('#ghead .back');await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('.chead [data-todgo]');
await A.p.click('.chead [data-todgo]');await A.p.click('#todsh [data-gmgo=wy]');
await B.p.waitForSelector('#msgs .wyo:not(:disabled)',{timeout:15000});ok(true,'friend gets the would you rather question');
ok(!/Alice/.test(await lastCard(B)),'Bob can’t see answers before picking');
await B.p.click('#msgs .wyo.w0');
await A.p.waitForFunction(()=>/1 answered/.test(([...document.querySelectorAll('#msgs .gmc')].pop()||{}).textContent||''),null,{timeout:15000});ok(true,'Alice sees 1 answered, not what');
await A.p.click('#msgs .wyo.w0');
await A.p.waitForFunction(()=>/Same brain/.test(([...document.querySelectorAll('#msgs .gmc')].pop()||{}).textContent||''),null,{timeout:15000});ok(true,'matching picks: Same brain!');
ok(/Bob/.test(await lastCard(A)),'after picking you see who chose what');
ok((await A.p.$$('#msgs .gmc')).length===1,'answers don’t add extra bubbles');
await A.p.screenshot({path:SP+'wy-dm.png'});
// game streak: both played yesterday too
const t=await A.p.evaluate(()=>{const n=Date.now();return Math.floor((n-new Date(n).getTimezoneOffset()*6e4)/864e5)});
await A.p.waitForTimeout(2500);/* let the app's own profile saves finish first */
for(const [X,Y] of [[A,B],[B,A]])await X.p.evaluate(async([me,o,t])=>{const db=await window.claude.use('db');await db.doc('people/'+me).merge({gstreak:{[o]:[t-1,t]}})},[X.uid,Y.uid,t]);
await A.p.waitForFunction(()=>/🎲2/.test(document.querySelector('#cstk').textContent),null,{timeout:15000});ok(true,'game streak 🎲2 shows in the chat header');
const g=await A.p.evaluate(async([me,o])=>{const db=await window.claude.use('db');return(await db.doc('people/'+me).get()).data().gstreak[o]},[A.uid,B.uid]);ok(g&&g[1]===t,'playing a game today bumps your game streak');
// ---- daily question
await A.p.click('.chead .back');await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('#dqf');ok(true,'daily question card on the feed');
await B.p.click('.chead .back');await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('#dqf');
const q1=await A.p.textContent('.dqq'),q2=await B.p.textContent('.dqq');ok(q1===q2,'same question for everyone: '+q1);
await A.p.fill('#dqin','Pizza on the beach');await A.p.click('#dqf .btn');await A.p.waitForSelector('.dqa');ok(true,'answer saved');
await B.p.waitForFunction(()=>/1\s+friend answered/.test(document.querySelector('.dqc').textContent),null,{timeout:15000});ok(true,'friend sees how many answered');
ok(!/Pizza on the beach/.test(await B.p.textContent('.dqc')),'answers hidden until you answer');
await B.p.fill('#dqin','Sleeping in');await B.p.click('#dqf .btn');
await B.p.waitForFunction(()=>/Pizza on the beach/.test(document.querySelector('.dqc').textContent),null,{timeout:15000});ok(true,'after answering you see friends’ answers');
await B.p.screenshot({path:SP+'dq.png'});
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log("CRASH",e.message.split("\n").slice(0,6).join(" / "));process.exit(1)});
