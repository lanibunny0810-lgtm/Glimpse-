// Round 7 part 2: pinned messages, best friends, polls and lists in chats, send later, group story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5092);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5092/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice42@example.com'),B=await person('Bob','bob42@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const FX=path.join(__dirname,'fixtures');
const send=async(X,t)=>{await X.p.fill('#cf input',t);await X.p.press('#cf input','Enter');await X.p.waitForTimeout(400)};
const bub=(X,t)=>X.p.waitForFunction(t=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes(t)),t,{timeout:30000});
// ---- 1:1 chat: pin a message
await A.p.click('.tabs [data-go=friends]');await A.p.click(`.who[data-user="${B.uid}"]`);await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');
await send(A,'meet at the park at 4');await send(A,'bring snacks');
await A.p.click('#msgs .bub.me');await A.p.click('[data-mpin]');await A.p.waitForSelector('#pinbar .pinb');ok((await A.p.textContent('#pinbar')).includes('meet at the park'),'pinned message shows at the top');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:20000});await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#pinbar .pinb',{timeout:20000});
ok((await B.p.textContent('#pinbar')).includes('meet at the park'),'the other person sees the pin too');
const mp=await A.p.evaluate(async me=>JSON.stringify((await (await window.claude.use('db')).doc('people/'+me).get()).data().mpin),A.uid);ok(!mp.includes('park'),'only the message id is saved, not the text');
await send(B,'ok see you there');await B.p.click('#pinbar .pinx');await A.p.waitForFunction(()=>!document.querySelector('#pinbar .pinb'),null,{timeout:20000});ok(true,'anyone in the chat can unpin');
// ---- best friend
await A.p.click('.chead .back');await A.p.waitForSelector(`[data-chat="${B.uid}"]`);await A.p.waitForFunction(id=>document.querySelector(`[data-chat="${id}"]`).textContent.includes('💛'),B.uid,{timeout:20000});ok(true,'💛 shows next to a best friend in the chat list');
// ---- group with Cara
await B.p.click('.chead .back');const C=await person('Cara','cara42@example.com');
for(const [X,Y] of [[C,A],[A,C],[C,B],[B,C]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');await A.p.fill('#gf [name=name]','Trip crew');
await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');await A.p.waitForSelector('#ghead',{timeout:10000});
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector('[data-group]',{timeout:20000});await B.p.click('[data-group]');await B.p.waitForSelector('#ghead');
// poll
await A.p.click('#ghead [data-todgo]');await A.p.waitForSelector('#pof');await A.p.fill('#pof [name=q]','Pizza or tacos?');await A.p.fill('#pof [name=o1]','Pizza');await A.p.fill('#pof [name=o2]','Tacos');await A.p.click('#pof .btn');
await bub(B,'Pizza or tacos?');ok(!!(await B.p.$('.pollc')),'poll shows in the group');await B.p.click('[data-pov$="|1"]');
await A.p.waitForFunction(()=>{const b=document.querySelector('.pollc [data-pov$="|1"] b');return b&&b.textContent==='1'},null,{timeout:20000});ok(true,'votes are counted for everyone');
await A.p.click('[data-pov$="|1"]');await B.p.waitForFunction(()=>/2 votes/.test(document.querySelector('.pollc').textContent),null,{timeout:20000});ok(true,'second vote counted');
await A.p.screenshot({path:SP+'poll.png'});
// shared list
await A.p.click('#ghead [data-todgo]');await A.p.waitForSelector('#lsf');await A.p.fill('#lsf [name=n]','Packing list');await A.p.click('#lsf .btn');
await B.p.waitForSelector('.listc [data-lsin]',{timeout:20000});await B.p.fill('.listc [data-lsin]','sunscreen');await B.p.press('.listc [data-lsin]','Enter');
await A.p.waitForFunction(()=>{const l=document.querySelector('.listc');return l&&l.textContent.includes('sunscreen')},null,{timeout:20000});ok(true,'anyone can add to the list');
await A.p.click('.listc .lsck');await B.p.waitForSelector('.listc .lsr.done',{timeout:20000});ok((await B.p.textContent('.listc')).includes('1/1 done'),'ticking shows for everyone');
await A.p.screenshot({path:SP+'list.png'});
// group story
await A.p.click('#ghead [data-cmore]');await A.p.setInputFiles('#gsfile',FX+'/face.jpg');await toastHas(A,'Added to the group story');
await A.p.waitForSelector('#pinbar .gsbar',{timeout:20000});ok(true,'group story bar shows in the group');
await B.p.click('#ghead [data-go=chats]').catch(()=>B.p.click('.chead .back'));await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector(`[data-gsring]`,{timeout:20000});ok(true,'friends see the group story ring in their feed');
await B.p.click('[data-gsring]');await B.p.waitForSelector('.gsvm img',{timeout:20000});ok(true,'tapping the ring opens the group story');await B.p.screenshot({path:SP+'gstory.png'});
await B.p.click('[data-gsvx]');ok(!(await B.p.$('.gsvm')),'viewer closes');
// send later (to the group)
await A.p.click('[data-slopen]');await A.p.waitForSelector('#slf');const when=await A.p.evaluate(()=>{const d=new Date(Date.now()+60000);const p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`});
await A.p.fill('#slf [name=t]','surprise later!');await A.p.fill('#slf [name=d]',when);await A.p.click('#slf .btn');await toastHas(A,'Scheduled');
ok((await A.p.textContent('#chbar')).includes('surprise later!'),'scheduled message is listed with a Cancel button');
ok(!(await A.p.evaluate(()=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes('surprise later!')))),'not sent yet');
await B.p.waitForSelector('#ghead');await B.p.waitForFunction(t=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes(t)),'surprise later!',{timeout:120000}); // due at the next whole minute, sent by the 20 s tickok(true,'scheduled message arrives when the time comes');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
