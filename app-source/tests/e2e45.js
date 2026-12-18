// Round 8: shared places map (add with search, filters, want to go, ask, edit, delete).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5093);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5093/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice45@example.com'),B=await person('Bob','bob45@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==','base64');
for(const X of [A,B]){await X.ctx.route('https://tile.openstreetmap.org/**',r=>r.fulfill({status:200,contentType:'image/png',body:PNG}));
  await X.ctx.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify([{lat:'51.50073',lon:'-0.12463',name:'Big Ben',display_name:'Big Ben, Westminster, London'}])}));
  X.p.on('dialog',d=>d.accept())}
// Alice: open the map from the feed and add a place by searching
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.spfeed',{timeout:15000});
ok((await A.p.textContent('.spfeed')).includes('Pin your favourite places'),'feed card invites you to pin places');
await A.p.click('.spfeed');await A.p.waitForSelector('#spm #spv');
ok((await A.p.textContent('#spl')).includes('No places yet'),'empty map says no places yet');
await A.p.click('[data-spadd]');await A.p.waitForSelector('#spf');
ok(await A.p.isVisible('#spcross'),'add mode shows the 📍 crosshair');
ok((await A.p.textContent('#spf')).includes('Don’t add your home'),'safety reminder shown');
await A.p.fill('#spq','big ben');await A.p.click('[data-spfind]');await A.p.waitForSelector('[data-spgo="0"]');await A.p.click('[data-spgo="0"]');
ok(await A.p.inputValue('#spn')==='Big Ben','picking a search result fills in the name');
await A.p.click('[data-spcat=cafe]');await A.p.click('[data-spr="4"]');await A.p.fill('#spxx','Get the hot chocolate!');
await A.p.click('#spf .btn:not(.alt)');await A.p.waitForSelector('.sppin.me',{timeout:5000});
ok((await A.p.textContent('#spc')).includes('Get the hot chocolate!'),'saved place opens with the tip');
ok(await A.p.$$eval('.spinfo .spst',e=>e[0]&&e[0].getAttribute('aria-label'))==='4 out of 5 stars','rating saved');
await A.p.waitForTimeout(1200);
// Bob sees it as new
await B.p.click('.tabs [data-go=feed]');await B.p.waitForFunction(()=>document.querySelector('.spfeed .spnew'),null,{timeout:15000});
ok((await B.p.textContent('.spfeed .spnew')).includes('1 new'),'friend sees "1 new" on the feed card');
await B.p.click('.spfeed');await B.p.waitForSelector('#spl [data-spsel]');
ok((await B.p.textContent('#spl')).includes('Big Ben')&&(await B.p.textContent('#spl')).includes('Alice'),'list shows Alice’s place');
ok(await B.p.$('.sppin')!==null,'pin is drawn on the map');
await B.p.click('#spl [data-spsel]');await B.p.waitForSelector('[data-spwant]');
ok((await B.p.textContent('#spc')).includes('hot chocolate'),'friend can read the tip');
ok(await B.p.$('[data-spedit]')===null&&await B.p.$('[data-spask]')!==null,'friend gets Ask, not Edit');
ok((await B.p.getAttribute('#spc a.btn','href')).includes('51.50073,-0.12463'),'directions link points at the place');
await B.p.click('[data-spwant]');await B.p.waitForSelector('[data-spwant][aria-pressed=true]');
await B.p.click('[data-spf=want]');ok((await B.p.$$('#spl [data-spsel]')).length===1,'want-to-go filter shows the saved place');
await B.p.click('[data-spf=food]');ok((await B.p.$$('#spl [data-spsel]')).length===0,'category filter hides other kinds');
await B.p.click('[data-spf=cafe]');ok((await B.p.$$('#spl [data-spsel]')).length===1,'café filter finds it');
await B.p.screenshot({path:SP+'e2e45-bob.png'});
// Alice sees Bob wants to go
await A.p.waitForFunction(()=>document.querySelector('#spc')&&document.querySelector('#spc').textContent.includes('Bob'),null,{timeout:15000});
ok((await A.p.textContent('#spc')).includes('wants to go'),'owner sees who wants to go');
// Bob asks Alice about it
await B.p.click('#spl [data-spsel]');await B.p.click('[data-spask]');await B.p.waitForSelector('#cf input[name=m]');await B.p.waitForTimeout(200);
ok((await B.p.inputValue('#cf input[name=m]')).startsWith('About Big Ben'),'Ask opens the chat with a starter message');
ok(await B.p.$('#spm')===null,'map closes when chatting');
// Alice edits: zoom, drag the map to move the pin, rename
await A.p.click('[data-spedit]');await A.p.waitForSelector('#spf');ok(await A.p.inputValue('#spn')==='Big Ben','edit form is filled in');
const st=()=>A.p.evaluate(()=>window.glimpseMap());const s0=await st();
await A.p.click('[data-spz="1"]');ok((await st()).z===s0.z+1,'+ zooms in');await A.p.click('[data-spz="-1"]');ok((await st()).z===s0.z,'− zooms out');
const bx=await A.p.$eval('#spv',e=>{const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}});
await A.p.mouse.move(bx.x,bx.y);await A.p.mouse.down();await A.p.mouse.move(bx.x+40,bx.y+20,{steps:5});await A.p.mouse.move(bx.x+80,bx.y+40,{steps:5});await A.p.mouse.up();
const s1=await st();ok(s1.lo<s0.lo&&s1.la>s0.la,'dragging the map moves the pin spot');
await A.p.fill('#spn','Big Ben café');await A.p.click('#spf .btn:not(.alt)');await A.p.waitForSelector('[data-spedit]');
const sp=(await A.p.evaluate(()=>window.glimpseMap())).mine;ok(sp.length===1&&sp[0].n==='Big Ben café'&&Math.abs(sp[0].lo-s1.lo)<1e-4,'edit saved name and new spot');
ok(sp[0].c==='cafe'&&sp[0].r===4&&sp[0].x==='Get the hot chocolate!','edit kept kind, rating and tip');
await A.p.screenshot({path:SP+'e2e45-alice.png'});
// profile button
await A.p.click('[data-spx]');ok(await A.p.$('#spm')===null,'close button closes the map');
await B.p.click('.chead .back');await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-user="${A.uid}"]`,{timeout:10000});await B.p.locator(`[data-user="${A.uid}"]:visible`).first().click();await B.p.waitForSelector(`[data-spopen="u:${A.uid}"]`,{timeout:10000});
ok((await B.p.textContent(`[data-spopen="u:${A.uid}"]`)).includes('Alice’s favourite places'),'profile shows favourite places button');
await B.p.click(`[data-spopen="u:${A.uid}"]`);await B.p.waitForSelector('#spl [data-spsel]');ok(await B.p.$(`[data-spf="u:${A.uid}"][aria-pressed=true]`)!==null,'opens filtered to that friend');
await B.p.keyboard.press('Escape');ok(await B.p.$('#spm')===null,'Escape closes the map');
// delete
await A.p.click('.spfeed');await A.p.waitForSelector('#spl [data-spsel]');await A.p.click('#spl [data-spsel]');await A.p.click('[data-spdel]');await A.p.waitForTimeout(300);
ok((await A.p.evaluate(()=>window.glimpseMap())).mine.length===0,'delete removes the place');
await B.p.click('.tabs [data-go=feed]');await B.p.click('.spfeed');await B.p.waitForFunction(()=>document.querySelector('#spl').textContent.includes('No places yet'),null,{timeout:10000}).then(()=>ok(true,'friend sees it gone'),()=>ok(false,'friend sees it gone'));
ok(errs.length===0,'no page errors '+errs.join(' | '));
await b.close();srv.close();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
