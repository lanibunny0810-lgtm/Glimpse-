// Round 6 part 1: collage, front + back, loop video, weekly challenge, throwback.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5089);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5089/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice39@example.com'),B=await person('Bob','bob39@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const FX=path.join(__dirname,'fixtures');
// ---- collage
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-collage]');await A.p.waitForSelector('.colm');
ok(await A.p.$eval('[data-coluse]',b=>b.disabled),'collage needs at least 2 photos');
await A.p.setInputFiles('#colfile',[FX+'/face.jpg',FX+'/c0.png',FX+'/feed.png']);await A.p.waitForSelector('.colm .colprev');
ok(await A.p.$$eval('.colm .colthumbs img',x=>x.length)===3,'3 photos in the collage');
ok(await A.p.$$eval('.colm [data-collay]',x=>x.length)===3,'3 layouts for 3 photos');
await A.p.click('.colm [data-collay="1"]');await A.p.click('.colm [data-colbg="1"]');
const px=await A.p.$eval('.colm .colprev',c=>Array.from(c.getContext('2d').getImageData(2,2,1,1).data).slice(0,3));ok(px[0]>240&&px[1]<230,'background colour shows in the gaps '+px);
await A.p.screenshot({path:SP+'collage.png'});
await A.p.click('.colm [data-colrm="2"]');ok(await A.p.$$eval('.colm [data-collay]',x=>x.length)===2,'removing a photo switches to 2-photo layouts');
await A.p.click('[data-coluse]');await A.p.waitForSelector('#big');ok(!(await A.p.$('.colm')),'collage goes to the post editor');
await A.p.fill('#cap','my collage');await A.p.click('#share');await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('my collage')),null,{timeout:20000});ok(true,'collage posted');
// ---- front + back
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-dual]');await A.p.waitForSelector('.dualm video');await A.p.waitForTimeout(800);await A.p.click('[data-dualgo]');
await A.p.waitForSelector('#big',{timeout:20000});ok(!(await A.p.$('.dualm')),'front + back photo goes to the editor');await A.p.screenshot({path:SP+'dual.png'});
await A.p.fill('#cap','two cams');await A.p.click('#share');await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('two cams')),null,{timeout:20000});
// ---- loop video
await A.p.click('.tabs [data-go=feed]');await A.p.click('.tabs [data-go=create]');
if(await A.p.$('[data-loop]')){await A.p.click('[data-loop]');await A.p.waitForSelector('.loopm video');await A.p.waitForTimeout(800);await A.p.click('[data-loopgo]');
  await A.p.waitForSelector('#vcan',{timeout:40000});ok(!(await A.p.$('.loopm')),'loop video opens in the video editor');
  await A.p.fill('#cap','loop time');await A.p.click('#share');await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('loop time')),null,{timeout:40000});ok(!!(await A.p.$('.post video.shot')),'loop video posted')}
else ok(false,'loop video button shows');
// ---- weekly challenge
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.wchc');const theme=await A.p.textContent('.wchc .wcht');ok(theme.trim().length>2,'challenge card shows the theme: '+theme.trim());
await A.p.click('[data-wchgo]');await A.p.click('[data-scene=meadow]');await A.p.waitForSelector('#big');ok(!!(await A.p.$('[data-wch-clear]')),'editor says you’re joining the challenge');
await A.p.fill('#cap','challenge entry');await A.p.click('#share');await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('challenge entry')),null,{timeout:20000});
ok((await A.p.textContent('.post:first-of-type')).includes('🏆'),'post shows the challenge tag');
await A.p.waitForFunction(()=>/You’re in/.test(document.querySelector('.wchc').textContent));ok(true,'card says you’re in');
const wc=await A.p.evaluate(async me=>(await (await window.claude.use('db')).doc('people/'+me).get()).data().posts.find(p=>p.cap==='challenge entry').wc,A.uid);ok(Number.isInteger(wc)&&wc>2900,'post saved with the week number '+wc);
await B.p.click('.tabs [data-go=me]');await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.wchc .otdg button',{timeout:20000});ok(true,'friend sees the entry on the challenge card');
await B.p.click('#wchx');await B.p.waitForTimeout(300);ok(!(await B.p.$('.wchc')),'card can be hidden for the week');
// ---- throwback
await A.p.evaluate(async me=>{const db=await window.claude.use('db'),r=db.doc('people/'+me),d=(await r.get()).data();d.posts=d.posts.map(p=>p.cap==='my collage'?{...p,t:Date.now()-400*864e5}:p);await r.set(d)},A.uid);
await A.p.waitForSelector('.post .tbb',{timeout:20000});await A.p.click('.post .tbb');await A.p.waitForSelector('#big',{timeout:20000});
ok((await A.p.inputValue('#cap')).startsWith('⏪'),'throwback caption starts with ⏪');await A.p.screenshot({path:SP+'throwback.png'});
await A.p.click('#tostory');await toastHas(A,'story');await A.p.waitForTimeout(2000);const st=await A.p.evaluate(async me=>(await (await window.claude.use('db')).doc('people/'+me).get()).data().stories.length,A.uid);ok(st===1,'throwback shared to the story '+st);
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
