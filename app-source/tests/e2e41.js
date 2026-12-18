// Round 7 part 1: draw on photos, adjust photos, text size, app lock.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5091);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5091/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice41@example.com'),B=await person('Bob','bob41@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const avg=(X,sel)=>X.p.$eval(sel,im=>{const c=document.createElement('canvas');c.width=c.height=60;const x=c.getContext('2d');x.drawImage(im,0,0,60,60);const d=x.getImageData(0,0,60,60).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]+d[i+1]+d[i+2];return s/(d.length/4)/3});
// ---- draw
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');
await A.p.click('[data-tray="d"]');await A.p.waitForSelector('#drw.on');ok(true,'draw tray turns on the drawing layer');
await A.p.click('[data-drwc="#ffd84d"]');await A.p.click('[data-drww="16"]');
const box=await A.p.$eval('#drw',c=>{const r=c.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}});
const line=async(y)=>{await A.p.mouse.move(box.x+box.w*.2,box.y+box.h*y);await A.p.mouse.down();for(let i=1;i<=10;i++)await A.p.mouse.move(box.x+box.w*(.2+.06*i),box.y+box.h*y);await A.p.mouse.up()};
await line(.5);await line(.3);
const px=(y)=>A.p.$eval('#drw',(c,y)=>Array.from(c.getContext('2d').getImageData(300,Math.round(600*y),1,1).data),y);
ok((await px(.5))[3]>200&&(await px(.3))[3]>200,'two strokes drawn');
await A.p.click('[data-drwu]');ok((await px(.3))[3]===0&&(await px(.5))[3]>200,'undo removes the last stroke');
ok((await A.p.textContent('[data-tray="d"]')).includes('✓'),'draw tab shows a tick');
await A.p.screenshot({path:SP+'draw.png'});
// ---- adjust
await A.p.click('[data-tray="a"]');await A.p.waitForSelector('[data-adj="b"]');const b0=await avg(A,'#big');
await A.p.$eval('[data-adj="b"]',i=>{i.value='50';i.dispatchEvent(new Event('input',{bubbles:true}))});await A.p.waitForTimeout(600);const b1=await avg(A,'#big');
ok(b1>b0+20,`brightness slider brightens the photo (${b0.toFixed(0)} → ${b1.toFixed(0)})`);
ok(await A.p.$eval('[data-adj="b"]',i=>i.parentNode.querySelector('output').textContent)==='+50','slider shows its value');
await A.p.click('[data-adjrot]');await A.p.waitForTimeout(400);await A.p.screenshot({path:SP+'adjust.png'});
await A.p.click('[data-tray="f"]');await A.p.click('[data-tray="a"]');ok(await A.p.$eval('[data-adj="b"]',i=>i.value)==='50','adjustments are kept when switching tabs');
await A.p.click('[data-adjreset]');await A.p.waitForTimeout(500);const b2=await avg(A,'#big');ok(Math.abs(b2-b0)<3,'reset goes back to the original');
await A.p.$eval('[data-adj="b"]',i=>{i.value='40';i.dispatchEvent(new Event('input',{bubbles:true}))});await A.p.waitForTimeout(500);
await A.p.fill('#cap','drawn and adjusted');await A.p.click('#share');await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('drawn and adjusted')),null,{timeout:20000});
await A.p.waitForFunction(()=>{const i=document.querySelector('.post img.shot');return i&&i.complete&&i.naturalWidth>0},null,{timeout:20000});
const pp=await A.p.$eval('.post img.shot',im=>{const c=document.createElement('canvas');c.width=c.height=600;const x=c.getContext('2d');x.drawImage(im,0,0,600,600);return Array.from(x.getImageData(300,300,1,1).data)});
ok(pp[0]>200&&pp[1]>180&&pp[2]<140,'the drawing is in the posted photo '+pp);
// ---- text size
await A.p.click('.tabs [data-go=me]');await A.p.click('[data-ts="1.3"]');ok(await A.p.$eval('#main',m=>m.style.zoom)==='1.3','extra large text zooms the app');
await A.p.click('[data-ts="1"]');ok(await A.p.$eval('#main',m=>m.style.zoom)==='','back to normal');
// ---- app lock
await A.p.click('[data-lkset]');await A.p.waitForSelector('#lockov');for(const k of '1234')await A.p.keyboard.press(k);await A.p.waitForFunction(()=>/again/i.test(document.querySelector('#lockov h2').textContent));
for(const k of '1234')await A.p.keyboard.press(k);await toastHas(A,'App lock is on');ok(!!(await A.p.evaluate(()=>localStorage.getItem('glimpse-lock'))),'code saved (hashed)');
ok(!(await A.p.evaluate(()=>localStorage.getItem('glimpse-lock'))).includes('1234'),'the code itself isn’t stored');
await A.p.reload();await A.p.waitForSelector('#lockov',{timeout:20000});ok(true,'app opens locked');await A.p.screenshot({path:SP+'lock.png'});
for(const k of '0000')await A.p.click(`[data-lk="${k}"]`);await A.p.waitForFunction(()=>/Wrong/.test(document.querySelector('#lockov .lkm').textContent));ok(true,'wrong code is refused');
for(const k of '1234')await A.p.click(`[data-lk="${k}"]`);await A.p.waitForFunction(()=>!document.querySelector('#lockov'));ok(true,'right code unlocks');
await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.click('.tabs [data-go=me]');await A.p.click('[data-lkoff]');for(const k of '1234')await A.p.keyboard.press(k);await toastHas(A,'App lock is off');
ok(!(await A.p.evaluate(()=>localStorage.getItem('glimpse-lock'))),'lock can be turned off');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
