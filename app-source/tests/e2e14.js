// Language setting: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5063);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5063/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice14@example.com'),B=await person('Bob','bob14@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');await A.p.fill('#cap','Home');await A.p.click('#share');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('Home')),null,{timeout:20000});
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.langs');
ok((await A.p.$$('.card .langs button')).length===7,'Profile has a Language card with 7 languages');
await A.p.click('.card [data-lang=es]');await A.p.waitForLoadState('load');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForSelector('.langs',{timeout:20000});
ok(await A.p.evaluate(()=>document.documentElement.lang)==='es','page language is Spanish');
ok((await A.p.textContent('.tabs')).includes('Inicio'),'tabs are in Spanish ('+(await A.p.textContent('.tabs')).replace(/\s+/g,' ').trim()+')');
ok((await A.p.textContent('#main')).includes('Idioma'),'stays on the profile after switching');
ok(await A.p.getAttribute('.card [data-lang=es]','aria-pressed')==='true','Español is ticked');
await A.p.screenshot({path:SP+'lang1.png'});
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.post .cap');
ok((await A.p.textContent('.post .cap')).includes('Home'),'people’s own words are not translated (caption "Home" stays)');
await A.p.locator('.post [data-pin]').click();await A.p.waitForFunction(()=>/Fijada/.test(document.querySelector('#toast').textContent),null,{timeout:5000}).then(()=>ok(true,'pop-up messages are in Spanish'),()=>ok(false,'pop-up messages are in Spanish'));
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#cap');
ok(/Escribe/.test(await A.p.getAttribute('#cap','placeholder')),'text box hints are in Spanish');
await A.p.screenshot({path:SP+'lang2.png'});
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.card [data-lang=ja]');await A.p.click('.card [data-lang=ja]');await A.p.waitForLoadState('load');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
ok((await A.p.textContent('.tabs')).includes('ホーム'),'switches to Japanese');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForTimeout(500);await A.p.screenshot({path:SP+'lang3.png'});
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.card [data-lang=en]');await A.p.click('.card [data-lang=en]');await A.p.waitForLoadState('load');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
ok((await A.p.textContent('.tabs')).includes('Home')&&await A.p.evaluate(()=>document.documentElement.lang)==='en','back to English');
const ctx=await b.newContext({viewport:{width:420,height:860}});const C=await ctx.newPage();C.on('pageerror',e=>errs.push('C: '+e.message));
await C.goto('http://localhost:5063/');await C.waitForSelector('#auf',{timeout:20000});ok((await C.$$('.langs button')).length===7,'sign-in screen has the language picker');
await C.click('[data-lang=de]');await C.waitForLoadState('load');await C.waitForSelector('#auf',{timeout:20000});
ok(/Passwort|Konto/.test(await C.textContent('#main')),'sign-in screen in German');await C.screenshot({path:SP+'lang4.png'});
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
