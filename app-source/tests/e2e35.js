// Glimpse round 4: daily photo prompt, post reactions, photo descriptions, scheduled posts, birthdays,
// editing messages, view once, chat search, wallpapers and pinned chats.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5081);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch();const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5081/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice35@example.com'),B=await person('Bob','bob35@example.com');
for(const [X,Y] of [[A,B],[B,A]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
const feed=async X=>{await X.p.click('.tabs [data-go=feed]');await X.p.waitForTimeout(300)};
const blur=X=>X.p.evaluate(()=>document.activeElement&&document.activeElement.blur());
const merge=(X,patch)=>X.p.evaluate(async([u,p])=>{const db=await window.claude.use('db');await db.doc('people/'+u).merge(p)},[X.uid,patch]);
const doc=(X,u)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');return (await db.doc('people/'+u).get()).data()},u||X.uid);
// ---- daily photo prompt: Bob answers first; Alice can't see it until she answers
await feed(B);await B.p.waitForSelector('.prc [data-prompt]',{timeout:15000});const prompt=await B.p.textContent('.prc b');ok(prompt.length>3,'today’s prompt: '+prompt);
await B.p.click('.prc [data-prompt]');await B.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await B.p.waitForSelector('#cap',{timeout:15000});
ok(/Answering today’s prompt/.test(await B.p.textContent('#main')),'editor shows the prompt being answered');
await B.p.fill('#cap','my answer');await B.p.click('#share');await B.p.waitForSelector('.post .prtag2',{timeout:20000});ok(true,'answer is tagged with the prompt');
const bPost=(await doc(B)).posts[0];ok(bPost.pr>0,'post saved with the prompt day');
await feed(A);await A.p.waitForFunction(()=>/1 friend has answered/.test((document.querySelector('.prc')||{}).textContent||''),null,{timeout:15000});
ok(!(await A.p.$(`.post[data-id="${bPost.id}"]`)),'Bob’s answer is hidden until Alice answers');
await A.p.screenshot({path:SP+'g35-prompt.png'});
await A.p.click('.prc [data-prompt]');await A.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#palt',{timeout:15000});
await A.p.fill('#palt','A smiling face in the sun');await A.p.fill('#cap','me too');await A.p.click('#share');
await A.p.waitForSelector(`.post[data-id="${bPost.id}"]`,{timeout:20000});ok(true,'after answering, Bob’s answer shows up');
ok(await A.p.$eval('.post[data-owner="'+A.uid+'"] img.shot',i=>i.alt)==='A smiling face in the sun','photo description is used as the picture’s alt text');
// ---- reactions
await A.p.click(`.post[data-id="${bPost.id}"] [data-prxo]`);await A.p.click(`.post[data-id="${bPost.id}"] [data-prx$="|🔥"]`);
await A.p.waitForSelector(`.post[data-id="${bPost.id}"] .prxs span.on`,{timeout:8000});ok(/🔥 1/.test(await A.p.textContent(`.post[data-id="${bPost.id}"] .prxs`)),'reaction counted');
await blur(B);await B.p.waitForFunction(id=>/🔥 1/.test((document.querySelector(`.post[data-id="${id}"] .prxs`)||{}).textContent||''),bPost.id,{timeout:15000});ok(true,'Bob sees the 🔥 reaction');
await A.p.screenshot({path:SP+'g35-reactions.png'});
// ---- scheduled post
await B.p.click('.tabs [data-go=create]');await B.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await B.p.waitForSelector('#pat',{timeout:15000});
const later=await B.p.evaluate(()=>{const d=new Date(Date.now()+3*36e5),z=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`});
await B.p.fill('#pat',later);await B.p.fill('#cap','from the future');await B.p.click('#share');await B.p.waitForSelector('.post .schtag',{timeout:20000});ok(true,'Bob sees his scheduled post marked');
const sPost=(await doc(B)).posts.find(p=>p.cap==='from the future');ok(sPost&&sPost.at>Date.now(),'scheduled time saved');
await feed(A);await A.p.waitForTimeout(2500);ok(!(await A.p.$(`.post[data-id="${sPost.id}"]`)),'Alice can’t see it before its time');
// ---- birthdays
const td=await B.p.evaluate(()=>{const t=new Date();return String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')});
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('[data-edit], #editp, .edit-btn',{timeout:8000}).catch(()=>{});
await merge(B,{bd:td});await feed(A);await A.p.click('.tabs [data-go=friends]');await feed(A);
await A.p.waitForSelector('.bdc [data-bdcard]',{timeout:15000});ok(/has a birthday today/.test(await A.p.textContent('.bdc')),'birthday card on the feed');
await A.p.click('.bdc [data-bdcard]');await A.p.waitForFunction(()=>/Card sent/.test(document.querySelector('#main').textContent),null,{timeout:15000});ok(true,'card sent');
// ---- chats: edit, search, wallpaper, pin, view once
await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf');
await A.p.waitForSelector('#msgs .bub.bdm',{timeout:15000});ok(true,'the birthday card is a special bubble');
await A.p.fill('#cf input','hello there');await A.p.press('#cf input','Enter');await A.p.waitForFunction(()=>/hello there/.test(document.querySelector('#msgs').textContent));
await A.p.waitForTimeout(800);await A.p.click('#msgs .bub[data-mine]:not(.bdm)');await A.p.waitForTimeout(300);console.log('ERRS',JSON.stringify(errs));console.log('MACT',await A.p.evaluate(()=>[...document.querySelectorAll('.mact')].map(x=>x.outerHTML.slice(0,600)).join('|')||document.querySelector('#msgs').innerHTML.slice(-900)));await A.p.click('[data-medit]');ok((await A.p.inputValue('#cf input'))==='hello there'&&!!(await A.p.$('#ebar')),'editing puts the text back in the box');
await A.p.fill('#cf input','hello friend');await A.p.press('#cf input','Enter');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-chat="${A.uid}"]`);
await B.p.waitForFunction(()=>/hello friend/.test(document.querySelector('#msgs').textContent)&&/\(edited\)/.test(document.querySelector('#msgs').textContent)&&!/hello there/.test(document.querySelector('#msgs').textContent),null,{timeout:15000});ok(true,'Bob sees the edited message marked (edited)');
await A.p.click('[data-cmore]');await A.p.waitForSelector('#cq');await A.p.fill('#cq','friend');await A.p.waitForTimeout(500);
{const t=await A.p.textContent('#msgs');ok(/1 message matches/.test(t),'chat search finds the message '+t.slice(0,200))}await A.p.fill('#cq','');await A.p.waitForTimeout(400);
await A.p.click('[data-setwall=sea]');await A.p.waitForSelector('.chat[data-wall=sea]',{timeout:8000});ok(true,'wallpaper applied');
await A.p.click('[data-cpin]');await A.p.waitForFunction(()=>/Unpin/.test(document.querySelector('[data-cpin]').textContent),null,{timeout:8000});
await A.p.click('[data-vo]');ok(/on/.test(await A.p.textContent('[data-vo]')),'view once on');
await A.p.screenshot({path:SP+'g35-chat.png'});
await A.p.fill('#cf input','secret!');await A.p.press('#cf input','Enter');
await B.p.waitForFunction(()=>/secret!/.test(document.querySelector('#msgs').textContent),null,{timeout:15000});ok(true,'Bob sees the view-once message');
await B.p.waitForTimeout(1500);await B.p.click('.chead .back');await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#msgs');await B.p.waitForTimeout(1500);
ok(!/secret!/.test(await B.p.textContent('#msgs')),'after leaving, it is gone for Bob');
await A.p.waitForFunction(()=>!/secret!/.test(document.querySelector('#msgs').textContent),null,{timeout:15000});ok(true,'and it is removed from Alice’s side too');
await A.p.click('.chead .back');await A.p.waitForSelector('.thread');ok(/📌/.test(await A.p.textContent('.thread')),'pinned chat on top with 📌');
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log("CRASH",e.message.split("\n").slice(0,6).join(" / "));process.exit(1)});
