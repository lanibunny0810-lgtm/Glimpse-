// Smooth updates: a new version installs without signing out, and the page returns to the same screen.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const SRC=process.env.ROOT||require('path').join(__dirname,'..'),ROOT=require('path').join(require('os').tmpdir(),'glimpse-updroot'),SP=(__dirname+'/shots/');
fs.cpSync(SRC,ROOT,{recursive:true});
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'max-age=600'});fs.createReadStream(f).pipe(r)}).listen(5052);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
let ver=3;function release(marker){ver++;
  fs.writeFileSync(ROOT+'/sw.js',fs.readFileSync(ROOT+'/sw.js','utf8').replace(/const VERSION='\d+'/,`const VERSION='${ver}'`));
  fs.writeFileSync(ROOT+'/index.html',fs.readFileSync(ROOT+'/index.html','utf8').replace(/<!--REL\w*-->|<\/body>/,m=>`<!--REL${marker}-->`+(m==='</body>'?m:'')))}
(async()=>{
const b=await chromium.launch();const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:700}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5052/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice5@example.com'),B=await person('Bob','bob5@example.com');
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
const p=A.p;ok(await p.evaluate(()=>!!navigator.serviceWorker.controller),'service worker is in control');
const update=()=>p.evaluate(()=>navigator.serviceWorker.getRegistration().then(r=>r.update()));
const html=()=>p.evaluate(()=>document.documentElement.innerHTML.match(/<!--REL(\w+)-->/)?.[1]||'none');

// 1) Safe moment: Alice is on her profile, scrolled down. A new version is uploaded.
await p.click('.tabs [data-go=me]');await p.waitForSelector('#signout');await p.evaluate(()=>scrollTo(0,400));await p.waitForTimeout(300);
const y0=await p.evaluate(()=>scrollY);
release('one');const nav=p.waitForEvent('framenavigated',{timeout:20000});await update();await nav;
await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await p.waitForTimeout(2500);
ok(await html()==='one','page reloaded onto the new version');
ok(!(await p.$('#auf')),'still signed in after the update');
ok(await p.$('#signout')!==null&&(await p.getAttribute('.tabs [data-go=me]','aria-current'))==='true','back on the same screen (Profile)');
const y1=await p.evaluate(()=>scrollY);ok(Math.abs(y1-y0)<30,`same scroll position (${y0} → ${y1})`);
ok(await p.$eval('#updbar',e=>e.hidden),'no update banner needed');

// 2) Busy: Alice is typing a message to Bob. The update waits and her text is kept.
await p.click('.tabs [data-go=friends]');await p.click(`.who[data-user="${B.uid}"]`);await p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await p.click(`[data-chat="${B.uid}"]`);
await p.waitForSelector('#cf input');await p.fill('#cf input','half-typed message');
let navigated=false;const onNav=f=>{if(f===p.mainFrame())navigated=true};p.on('framenavigated',onNav);
release('two');await update();await p.waitForSelector('#updbar:not([hidden])',{timeout:20000});await p.waitForTimeout(2500);
ok(!navigated,'did not reload while typing');ok(await p.inputValue('#cf input')==='half-typed message','the half-typed message is still there');
await p.screenshot({path:SP+'upd1.png'});
// she sends it; now it's safe, so the update finishes and she's back in the same chat
const nav2=p.waitForEvent('framenavigated',{timeout:20000});await p.press('#cf input','Enter');await nav2;p.off('framenavigated',onNav);
await p.waitForSelector('#msgs',{timeout:20000});await p.waitForTimeout(1500);
console.log('DBG html',await html(),await p.evaluate(()=>performance.getEntriesByType('navigation')[0].type));ok(await html()==='two','update finished right after sending');
ok((await p.textContent('#msgs')).includes('half-typed message'),'back in the same chat, and the message was sent');
await p.screenshot({path:SP+'upd2.png'});

// 3) Banner tap updates immediately
await p.fill('#cf input','another draft');release('three');await update();await p.waitForSelector('#updbar:not([hidden])',{timeout:20000});
const nav3=p.waitForEvent('framenavigated',{timeout:20000});await p.click('#updbar');await nav3;await p.waitForSelector('#msgs',{timeout:20000});
ok(await html()==='three','tapping the banner updates right away');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
