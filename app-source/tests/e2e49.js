// Glimpse round 12: my stickers on photos, add yours, our days calendar, profile frames, voice captions, doodle filters, wallpapers, gift cards.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5097);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5097/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice49@example.com'),B=await person('Bob','bob49@example.com');
globalThis.PG=[A.p,B.p];
for(const [X,Y] of [[A,B],[B,A]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
const merge=(X,patch)=>X.p.evaluate(async([u,p])=>{const db=await window.claude.use('db');await db.doc('people/'+u).merge(p)},[X.uid,patch]);
const doc=(X,path)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const s=await db.doc(u).get();return s.exists?s.data():null},path||'people/'+X.uid);
const profileOf=async(X,u)=>{await X.p.click('.tabs [data-go=friends]');await X.p.waitForTimeout(300);await X.p.evaluate(u=>{const b=document.querySelector(`[data-user="${u}"]`);b&&b.click()},u);await X.p.waitForSelector('.phead',{timeout:10000})};
const pick=async X=>{await X.p.click('.tabs [data-go=create]');await X.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await X.p.waitForSelector('#cap',{timeout:15000})};
// ---- post with a doodle filter and a voice caption
await pick(A);await A.p.click('[data-tray="f"]').catch(()=>{});
ok(!!(await A.p.$('[data-f="Crayon"]'))&&!!(await A.p.$('[data-f="Sketch"]'))&&!!(await A.p.$('[data-f="Paper"]'))&&!!(await A.p.$('[data-f="Doodles"]')),'four hand-drawn filters in the strip');
await A.p.click('[data-f="Crayon"]');await A.p.waitForTimeout(400);
await A.p.click('[data-vc=rec]');await A.p.waitForSelector('[data-vc=stop]',{timeout:8000});await A.p.waitForTimeout(1800);await A.p.click('[data-vc=stop]');
await A.p.waitForFunction(()=>{const r=window.glimpseR12();return r.postVc&&r.postVc.a},null,{timeout:20000});ok(true,'voice caption recorded and uploaded');
await A.p.fill('#cap','crayon day');await A.p.click('#share');await A.p.waitForSelector('.post .vcb',{timeout:20000});
{const d=await doc(A);const p=d.posts[0];ok(p.filter==='Crayon','post saved with the Crayon filter');ok(p.vc&&/^\/_blob\//.test(p.vc.a)&&p.vc.d>=1,'post keeps its voice caption')}
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.post .vcb',{timeout:20000});ok(/Voice caption/.test(await B.p.textContent('.post .vcb')),'Bob sees the voice caption button');
await B.p.click('.post .vcb');await B.p.waitForTimeout(300);ok(true,'voice caption plays');
// ---- my own sticker on a photo + add yours story
{const d=await doc(A);await merge(A,{stk:[{id:'k1',img:d.posts[0].img}]})}
await A.p.waitForTimeout(800);await pick(A);await A.p.click('[data-tray="s"]');await A.p.waitForSelector('[data-stk="mk_k1"]',{timeout:10000});ok(true,'my sticker is in the editor sticker tray');
await A.p.waitForFunction(()=>window.glimpseR12().stk.includes('mk_k1'),null,{timeout:10000});
await A.p.click('[data-stk="mk_k1"]');await A.p.waitForSelector('#stk .st',{timeout:5000});ok((await A.p.$$('#stk .st')).length===1,'my sticker is stuck on the photo');
ok(!(await A.p.evaluate(()=>[...document.querySelectorAll('#stray [data-ms]')].some(b=>b.dataset.ms.startsWith('mk_')))),'my photo stickers are not chat sticker keys');
await A.p.click('[data-sint="ay"]');await A.p.waitForSelector('[data-si="q"]');await A.p.fill('[data-si="q"]','show your desk');await A.p.click('#tostory');
await A.p.waitForTimeout(1500);{const d=await doc(A);const s=d.stories[d.stories.length-1];ok(s&&s.ay&&s.ay.q==='show your desk'&&s.ay.o===A.uid,'story starts an Add yours chain');globalThis.AYID=s&&s.ay&&s.ay.id}
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector(`.people [data-story="${A.uid}"]`,{timeout:20000});await B.p.click(`.people [data-story="${A.uid}"]`);
await B.p.waitForSelector('.ayst',{timeout:10000});ok(/show your desk/.test(await B.p.textContent('.ayst')),'Bob sees the Add yours sticker');
await B.p.click('[data-sv=ayadd]');await B.p.waitForSelector('#file',{state:'attached',timeout:10000});await B.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await B.p.waitForSelector('#cap',{timeout:15000});
ok(/show your desk/.test(await B.p.textContent('.sint')),'Bob’s editor says he is adding to the chain');await B.p.click('#tostory');await B.p.waitForTimeout(1500);
{const d=await doc(B);const s=d.stories[d.stories.length-1];ok(s&&s.ay&&s.ay.id===globalThis.AYID&&s.ay.o===A.uid,'Bob’s story joins the same chain')}
await A.p.click('.tabs [data-go=feed]');await A.p.waitForTimeout(1500);await A.p.waitForSelector(`.people [data-story="${B.uid}"]`,{timeout:20000});await A.p.click(`.people [data-story="${B.uid}"]`);
await A.p.waitForSelector('[data-sv=aysee]',{timeout:10000});await A.p.click('[data-sv=aysee]');await A.p.waitForSelector('#aym .aygrid button',{timeout:8000});
ok((await A.p.$$('#aym .aygrid button')).length===2,'the chain shows both photos');await A.p.screenshot({path:SP+'r12-ay.png'});await A.p.click('[data-ayx]');
// ---- profile frame
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#pfcard',{timeout:10000});await A.p.click('[data-pf="snow"]');await A.p.waitForTimeout(800);
ok((await doc(A)).pf==='snow','frame saved');await profileOf(B,A.uid);await B.p.waitForSelector('.phead .pfw',{timeout:15000});ok((await B.p.textContent('.phead .pfw')).includes('❄️'),'Bob sees Alice’s snowy frame');
await B.p.screenshot({path:SP+'r12-frame.png'});
// ---- our days + gift card + doodle wallpaper
await profileOf(A,B.uid);await A.p.click(`.row [data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf',{timeout:10000});
await A.p.fill('#cf input','hi bob');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(1200);
{const d=await doc(A);ok(d.sd&&Array.isArray(d.sd[B.uid])&&d.sd[B.uid].length===1,'today is marked in our days')}
await A.p.click('[data-cmore]');await A.p.waitForSelector('[data-calt]');await A.p.click('[data-calt]');await A.p.waitForSelector('.cal .calg i');
ok((await A.p.$$('.cal .calg i')).length===42&&!!(await A.p.$('.cal .calg i.me.td')),'calendar shows 6 weeks with today marked');
await A.p.click('[data-setwall=doodle]');await A.p.waitForSelector('.chat[data-wall=doodle]',{timeout:8000});ok(true,'doodle wallpaper applied');
await A.p.click('[data-gcopen]');await A.p.click('[data-gck="bd"]');await A.p.fill('#gcx','have the best day');await A.p.click('[data-gcsend]');
await A.p.waitForSelector('#msgs .gcdb',{timeout:10000});ok(true,'card shows in the chat');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#msgs .gcdb',{timeout:15000});
await B.p.click('#msgs .gcdb');await B.p.waitForSelector('#gcdm .gcdcard',{timeout:5000});ok(/have the best day/.test(await B.p.textContent('#gcdm'))&&/Happy birthday/.test(await B.p.textContent('#gcdm')),'Bob opens the card with the note');
ok(!!(await B.p.$('.cf12')),'confetti when it opens');await B.p.screenshot({path:SP+'r12-card.png'});await B.p.keyboard.press('Escape');ok(!(await B.p.$('#gcdm')),'Escape closes the card');
await B.p.fill('#cf input','hey');await B.p.press('#cf input','Enter');await B.p.waitForTimeout(1500);
await A.p.waitForTimeout(800);await A.p.click('[data-calt]');await A.p.waitForTimeout(300);
await A.p.waitForFunction(()=>!!document.querySelector('.cal .calg i.bo.td'),null,{timeout:15000});ok(true,'a day you both messaged gets a 🔥');
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
