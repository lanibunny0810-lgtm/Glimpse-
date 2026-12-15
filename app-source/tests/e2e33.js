// Post polls, collab posts, comment replies/likes, search, Wrapped, photo booth, plans in chats.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5079);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5079/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice33@example.com'),B=await person('Bob','bob33@example.com'),C=await person('Cara','cara33@example.com');
for(const [X,Y] of [[A,B],[B,A],[A,C],[C,A],[B,C],[C,B]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
const feed=async X=>{await X.p.click('.tabs [data-go=feed]');await X.p.waitForTimeout(300)};
// ---- a post with a poll, made together with Bob
await A.p.click('.tabs [data-go=create]');await A.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#cap',{timeout:15000});
await A.p.fill('#cap','Beach day with Bob');await A.p.click('[data-pq]');await A.p.waitForSelector('#ppq');
await A.p.fill('#ppq','Pizza or tacos?');await A.p.fill('#ppa','Pizza');await A.p.fill('#ppb','Tacos');await A.p.selectOption('#cosel',B.uid);
ok((await A.p.inputValue('#ppq'))==='Pizza or tacos?','poll stays filled in');
await A.p.click('#share');await A.p.waitForSelector('.post .ppoll',{timeout:20000});ok(/Pizza or tacos/.test(await A.p.textContent('.post .ppoll')),'post shows the poll');
await feed(B);await B.p.waitForSelector('.coinv',{timeout:15000});ok(true,'Bob is asked to collab');await B.p.click('.coinv [data-coa]');
await A.p.waitForSelector('.post .cow',{timeout:15000});ok(true,'post shows both people once Bob accepts');
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('.grid [data-open]',{timeout:15000});ok((await B.p.$$('.grid [data-open]')).length===1,'the collab post is on Bob’s profile too');
await feed(B);await B.p.waitForSelector('.post [data-pvote]');await B.p.click('.post [data-pvote$="|1"]');
await A.p.waitForFunction(()=>/100%/.test(document.querySelector('.post .ppoll').textContent),null,{timeout:15000});ok(true,'owner sees the poll result');
ok(!(await C.p.evaluate(()=>/%/.test((document.querySelector('.post .ppoll')||{}).textContent||''))),'results hidden until you vote');
// ---- comments: reply and like
await B.p.click('.post .cbtn');await B.p.fill('.post .cform input','So fun!');await B.p.click('.post .cform .btn');
await A.p.evaluate(()=>document.activeElement&&document.activeElement.blur());await A.p.waitForFunction(()=>/1/.test(document.querySelector('.post .cbtn').textContent),null,{timeout:15000});await A.p.click('.post .cbtn');
await A.p.waitForSelector('.post [data-crp]');await A.p.click('.post [data-crp]');ok(/Replying to/.test(await A.p.textContent('.post .cmts')),'reply mode');
await A.p.fill('.post .cform input','Thanks!');await A.p.click('.post .cform .btn');await A.p.waitForSelector('.post .ucmw.rep');ok(/Thanks/.test(await A.p.textContent('.post .ucmw.rep')),'reply sits under the comment');
await B.p.evaluate(()=>document.activeElement&&document.activeElement.blur());await B.p.waitForSelector('.post .ucmw.rep [data-ckl]',{timeout:15000});await B.p.click('.post .ucmw.rep [data-ckl]');
await A.p.evaluate(()=>document.activeElement&&document.activeElement.blur());await A.p.waitForFunction(()=>/♡ 1|♥ 1/.test(document.querySelector('.post .ucmw.rep .cma').textContent),null,{timeout:15000});ok(true,'comment likes count');
await A.p.screenshot({path:SP+'g33-post.png'});
// ---- search
await A.p.fill('#psq','beach');await A.p.waitForTimeout(700);ok(/1 post matches/.test(await A.p.textContent('#main')),'search finds the post');
await A.p.fill('#psq','zzzz');await A.p.waitForTimeout(700);ok(/No posts match/.test(await A.p.textContent('#main')),'search with no results');
await A.p.click('#psx');await A.p.waitForTimeout(300);
// ---- Wrapped
await A.p.evaluate(()=>localStorage.setItem('glimpse-wrapped-any','1'));await feed(A);await A.p.click('.tabs [data-go=friends]');await feed(A);
await A.p.waitForSelector('[data-wrap]',{timeout:10000});await A.p.click('[data-wrap]');await A.p.waitForSelector('.wrapm .wslide');
await A.p.click('.wrapm .wnext');ok(/You shared/.test(await A.p.textContent('.wrapm')),'Wrapped: posts slide');
await A.p.screenshot({path:SP+'g33-wrapped.png'});
for(let i=0;i<10;i++){if(!(await A.p.$('.wrapm')))break;if(/That’s a wrap/.test(await A.p.textContent('.wrapm')))break;await A.p.click('.wrapm .wnext')}
ok(/That’s a wrap/.test(await A.p.textContent('.wrapm')),'Wrapped: last slide');await A.p.click('.wrapm .x');
// ---- photo booth (fake camera)
await A.p.click('.tabs [data-go=create]');await A.p.waitForSelector('[data-booth]');await A.p.click('[data-booth]');await A.p.waitForSelector('.boothm [data-boothgo]');
await A.p.waitForTimeout(800);await A.p.click('.boothm [data-boothgo]');await A.p.waitForSelector('#cap',{timeout:40000});ok(!(await A.p.$('.boothm')),'photo booth: 4 shots become one photo in the editor');
await A.p.screenshot({path:SP+'g33-booth.png'});await A.p.click('#swap').catch(()=>{});
// ---- plans in a group chat
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Squad');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');await A.p.waitForSelector('#ghead',{timeout:10000});
for(const X of [B,C]){await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector('[data-group]',{timeout:15000});await X.p.click('[data-group]');await X.p.waitForSelector('#ghead')}
await A.p.click('#ghead [data-todgo]');await A.p.waitForSelector('#plf');await A.p.fill('#plf [name=n]','Sleepover');
const dd=await A.p.evaluate(()=>{const d=new Date(Date.now()+3*864e5);d.setHours(19,0,0,0);const z=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T19:00`});
await A.p.fill('#plf [name=d]',dd);await A.p.fill('#plf [name=w]','My house');await A.p.click('#plf .btn');
await B.p.waitForSelector('#msgs .planc [data-plr$="|y"]',{timeout:15000});ok(/Sleepover/.test(await B.p.textContent('#msgs .planc'))&&/3 days to go/.test(await B.p.textContent('#msgs .planc')),'plan card with countdown');
await B.p.click('#msgs .planc [data-plr$="|y"]');await C.p.waitForSelector('#msgs .planc [data-plr$="|n"]',{timeout:15000});await C.p.waitForFunction(()=>/Going 1/.test(document.querySelector('#msgs .planc').textContent),null,{timeout:15000});await C.p.click('#msgs .planc [data-plr$="|n"]');
await A.p.click('#msgs .planc [data-plr$="|y"]');
await A.p.waitForFunction(()=>/Everyone answered/.test(document.querySelector('#msgs .planc').textContent),null,{timeout:15000});ok(/Going 2/.test(await A.p.textContent('#msgs .planc'))&&/Can’t 1/.test(await A.p.textContent('#msgs .planc')),'RSVPs counted');
ok((await A.p.$$('#msgs .planc')).length===1,'one card per plan');
await A.p.screenshot({path:SP+'g33-plan.png'});
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log("CRASH",e.message.split("\n").slice(0,6).join(" / "));process.exit(1)});
