// Truth or dare in chats: start in a group, pick truth/dare, finish, chicken out, end with scores; works in a 1:1 chat too.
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
const A=await person('Alice','alice29@example.com'),B=await person('Bob','bob29@example.com'),C=await person('Cara','cara29@example.com');
for(const [X,Y] of [[A,B],[B,A],[C,A],[A,C],[C,B],[B,C]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Game night');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');
await A.p.waitForSelector('#ghead',{timeout:10000});
for(const X of [B,C]){await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector('[data-group]',{timeout:15000});await X.p.click('[data-group]');await X.p.waitForSelector('#ghead')}
const all=[A,B,C],by=u=>all.find(X=>X.uid===u);
ok(!!(await A.p.$('#ghead [data-todgo]')),'group chat has a truth or dare button');
await A.p.click('#ghead [data-todgo]');await A.p.waitForSelector('#todsh [data-todl="1"]');ok(true,'heat picker opens');
await A.p.click('#todsh [data-todl="1"]');ok(!(await A.p.$('#todsh')),'picker closes after choosing');
// whose turn is it? the card names someone other than Alice
const turnTo=async X=>X.p.evaluate(()=>{const c=[...document.querySelectorAll('#msgs .todc')].pop();return c&&c.querySelector('[data-tod=t]')?'me':c&&c.textContent});
await B.p.waitForFunction(()=>/truth or dare/i.test(([...document.querySelectorAll('#msgs .todc')].pop()||{}).textContent||''),null,{timeout:15000});ok(true,'others see the game card');
const who=[];for(const X of [B,C])who.push((await turnTo(X))==='me'?X:null);const P1=who.find(Boolean);
ok(!!P1&&who.filter(Boolean).length===1,'exactly one other player gets Truth / Dare buttons');
ok(!(await A.p.$('#msgs [data-tod=t]')),'the starter has no Truth button');
ok(/Waiting for/.test(await A.p.textContent('#msgs')),'others see who it is waiting for');
await P1.p.click('#msgs [data-tod=t]');
await P1.p.waitForSelector('#msgs [data-tod=ok]',{timeout:10000});ok(true,'picking truth shows a prompt with Done / Chicken out');
const q=await P1.p.evaluate(()=>[...document.querySelectorAll('#msgs .todc')].pop().querySelector('.todq').textContent);
ok(q.length>10&&!q.includes('*'),'prompt has a question with names filled in: '+q);
await A.p.waitForFunction(q=>document.querySelector('#msgs').textContent.includes(q),q,{timeout:10000});ok(true,'everyone sees the prompt');
ok(!(await A.p.$('#msgs [data-tod=ok]')),'only the player can mark it done');
await P1.p.fill('#cf [name=m]','My answer!');await P1.p.click('#cf .btn');
await P1.p.click('#msgs [data-tod=ok]');
// next turn goes to one of the two who haven't been asked yet (never P1 again)
const rest=all.filter(X=>X!==P1);let Q1=null;
for(let i=0;i<30&&!Q1;i++){for(const X of rest)if(await X.p.$('#msgs [data-tod=d]'))Q1=X;if(!Q1)await A.p.waitForTimeout(500)}
ok(!!Q1,'next turn goes to someone not asked yet');ok(!(await P1.p.$('#msgs [data-tod=d]')),'not the same person again');
ok(/did it ✅/.test(await Q1.p.textContent('#msgs')),'card says the last player did it');
await Q1.p.click('#msgs [data-tod=d]');await Q1.p.waitForSelector('#msgs .todc.td [data-tod=out]',{timeout:10000});ok(true,'dare card');
await Q1.p.click('#msgs [data-tod=out]');
const P2=rest.find(X=>X!==Q1);
await P2.p.waitForSelector('#msgs [data-tod=t]',{timeout:15000});ok(true,'then the last person who hasn’t played gets a turn');
ok(/chickened out 🐔/.test(await P2.p.textContent('#msgs')),'card says they chickened out');
await P2.p.screenshot({path:SP+'tod-group.png'});
// busy: starting another game while one is going
await B.p.click('#ghead [data-todgo]');await B.p.click('#todsh [data-todl="1"]');await B.p.waitForTimeout(500);
ok(!(await B.p.$('#todsh'))&&(await B.p.$$eval('#msgs .todc',e=>e.length))===(await A.p.$$eval('#msgs .todc',e=>e.length)),'can’t start a second truth or dare while one is going');
await P2.p.click('#msgs [data-tod=end]');
await A.p.waitForFunction(()=>/Game over/.test(([...document.querySelectorAll('#msgs .todc')].pop()||{}).textContent||''),null,{timeout:15000});
const sc=await A.p.evaluate(()=>[...document.querySelectorAll('#msgs .todc')].pop().textContent);
ok(/👑/.test(sc)&&sc.includes('1 ✅')&&sc.includes('1 🐔'),'game over card shows the scores: '+sc);
ok(!!(await A.p.$('#msgs [data-todgo="1"]')),'Play again button');
const lastSnip=await A.p.evaluate(async([me,k])=>{const db=await window.claude.use('db');const d=(await db.doc(`gmsg/${me}/g/${k}`).get()).data();return d.m.filter(m=>m.td).map(m=>m.td.s).join(',')},[A.uid,await A.p.evaluate(()=>document.querySelector('#msgs').dataset.with)]);
ok(/^turn/.test(lastSnip),'game moves are saved as the player’s own messages: '+lastSnip);
// 1:1 chat
await A.p.click('#ghead .back');await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('.chead [data-todgo]');
await A.p.click('.chead [data-todgo]');await A.p.click('#todsh [data-todl="0"]');
await B.p.click('#ghead .back');await B.p.click(`[data-chat="${A.uid}"]`);
await B.p.waitForSelector('#msgs [data-tod=d]',{timeout:15000});ok(true,'1:1 chat: the friend gets the turn');
await B.p.click('#msgs [data-tod=d]');await B.p.waitForSelector('#msgs [data-tod=ok]');await B.p.click('#msgs [data-tod=ok]');
await A.p.waitForSelector('#msgs [data-tod=t]',{timeout:15000});ok(true,'1:1 chat: then it’s back to you');
await A.p.screenshot({path:SP+'tod-dm.png'});
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log("CRASH",e.message.split("\n").slice(0,12).join(" / "));process.exit(1)});
