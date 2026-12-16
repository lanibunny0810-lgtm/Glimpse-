// Chat extras: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5074);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5074/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice25@example.com'),B=await person('Bob','bob25@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

const openDM=async(X,o)=>{await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector(`[data-chat="${o}"]`,{timeout:10000});await X.p.click(`[data-chat="${o}"]`);await X.p.waitForSelector('#cf input')};
const bubWith=(X,txt)=>X.p.waitForFunction(t=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes(t)),txt,{timeout:10000});
const tapBub=(X,txt)=>X.p.evaluate(t=>{const b=[...document.querySelectorAll('#msgs .bub')].find(b=>b.textContent.includes(t));b.click()},txt);
await openDM(A,B.uid);await openDM(B,A.uid);
await A.p.fill('#cf input','pizza tonight?');await A.p.press('#cf input','Enter');await bubWith(B,'pizza tonight?');
// reactions
await tapBub(B,'pizza tonight?');await B.p.waitForSelector('.mact');
ok(await B.p.isVisible('.mact [data-reply]'),'tapping a friend’s message shows Reply');
ok(await B.p.isVisible('.mact [data-report]'),'… and Report for their message');
ok(!(await B.p.isVisible('.mact .unsend')),'… but no Unsend on their message');
await B.p.screenshot({path:SP+'chat-actions.png'});
await B.p.click('.mact [data-rx="😂"]');
await A.p.waitForFunction(()=>{const r=document.querySelector('#msgs .rxs');return r&&r.textContent.includes('😂')},null,{timeout:10000});ok(true,'reaction shows up for the sender');
await tapBub(A,'pizza tonight?');await A.p.waitForSelector('.mact');ok(await A.p.isVisible('.mact .unsend'),'your own message still has Unsend');
await A.p.click('.mact [data-rx="😂"]');
await B.p.waitForFunction(()=>{const r=document.querySelector('#msgs .rxs');return r&&r.textContent.includes('😂2')},null,{timeout:10000});ok(true,'two of the same reaction show a count');
await tapBub(B,'pizza tonight?');await B.p.click('.mact [data-rx="😂"]');
await A.p.waitForFunction(()=>{const r=document.querySelector('#msgs .rxs');return r&&r.textContent.trim()==='😂'},null,{timeout:10000});ok(true,'tapping the same reaction again takes it back');
// replies
await tapBub(B,'pizza tonight?');await B.p.click('.mact [data-reply]');await B.p.waitForSelector('#rbar');
ok((await B.p.textContent('#rbar')).includes('pizza tonight?'),'reply bar shows the message you’re answering');
await B.p.fill('#cf input','yes please!!');await B.p.press('#cf input','Enter');
ok(!(await B.p.$('#rbar')),'reply bar goes away after sending');
await bubWith(A,'yes please!!');
ok(await A.p.evaluate(()=>{const b=[...document.querySelectorAll('#msgs .bub')].find(b=>b.textContent.includes('yes please!!'));const q=b.querySelector('.rquote');return !!q&&q.textContent.includes('pizza tonight?')&&q.textContent.includes('You')}),'reply shows a quote of the original');
await A.p.screenshot({path:SP+'chat-reply.png'});
await A.p.click('.rquote');await A.p.waitForSelector('.bub.flash',{timeout:3000});ok(true,'tapping the quote jumps to the original message');
// reaction survives a new message (doc is rewritten)
await tapBub(A,'yes please!!');await A.p.click('.mact [data-rx="❤️"]');await A.p.waitForTimeout(600);
await A.p.fill('#cf input','see you at 6');await A.p.press('#cf input','Enter');await bubWith(B,'see you at 6');await B.p.waitForTimeout(800);
ok(await B.p.evaluate(()=>[...document.querySelectorAll('#msgs .rxs')].some(r=>r.textContent.includes('❤️'))),'reactions stay after more messages are sent');
// photos
await A.p.setInputFiles('#cpfile',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#phsheet');await A.p.click('[data-phs=send]');
await B.p.waitForSelector('#msgs img.mphoto',{timeout:20000});
await B.p.waitForFunction(()=>{const i=document.querySelector('#msgs img.mphoto');return i.complete&&i.naturalWidth>0},null,{timeout:15000});ok(true,'photo arrives in the chat and loads');
await B.p.click('#msgs img.mphoto');await B.p.waitForSelector('.pzoom');ok(true,'tapping a photo opens it full screen');
await B.p.screenshot({path:SP+'chat-photo-zoom.png'});await B.p.click('.pzoom');
await B.p.screenshot({path:SP+'chat-photo.png'});
await B.p.evaluate(()=>{document.querySelector('#msgs .bub.photom').click()});await B.p.click('.mact [data-reply]');
ok((await B.p.textContent('#rbar')).includes('Photo'),'replying to a photo says “Photo”');
await B.p.click('#rbx');ok(!(await B.p.$('#rbar')),'× cancels the reply');
// unsend photo
await A.p.evaluate(()=>{document.querySelector('#msgs .bub.photom').click()});await A.p.click('.mact .unsend');
await B.p.waitForFunction(()=>!document.querySelector('#msgs img.mphoto'),null,{timeout:10000});ok(true,'unsending a photo removes it for your friend');
await B.p.click('.chead [data-go=chats]');await B.p.waitForSelector('.thread');
// group: reactions and replies
await A.p.click('.chead [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Pizza crew');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.click('#gf .btn');
await A.p.waitForSelector('#ghead',{timeout:10000});
await A.p.fill('#cf input','who wants pepperoni');await A.p.press('#cf input','Enter');
await B.p.waitForSelector('[data-group]',{timeout:15000});await B.p.click('[data-group]');await B.p.waitForSelector('#ghead');await bubWith(B,'who wants pepperoni');
await tapBub(B,'who wants pepperoni');await B.p.click('.mact [data-rx="🔥"]');
await A.p.waitForFunction(()=>{const r=document.querySelector('#msgs .rxs');return r&&r.textContent.includes('🔥')},null,{timeout:10000});ok(true,'group reactions work');
await tapBub(B,'who wants pepperoni');await B.p.click('.mact [data-reply]');await B.p.fill('#cf input','me!');await B.p.press('#cf input','Enter');
await bubWith(A,'me!');ok(await A.p.evaluate(()=>!!document.querySelector('#msgs .rquote')),'group replies show a quote');
await A.p.screenshot({path:SP+'group-reply.png'});
const tzd=await A.p.evaluate(async me=>{const db=await window.claude.use('db');const d=(await db.doc('people/'+me).get()).data();return[d.tz,new Date().getTimezoneOffset(),d.strem]},A.uid);
ok(tzd[0]===tzd[1]&&tzd[2]===true,'your time zone is saved for streak reminders, which are on by default '+JSON.stringify(tzd));
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
