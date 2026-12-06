const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5050);
const log=(...a)=>console.log(...a);let fails=0;const ok=(c,m)=>{log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const errs=[];global.ERRS=errs;global.PAGES=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:900},permissions:['camera','microphone']});const p=await ctx.newPage();PAGES.push(p);
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @@ '+String(e.stack).slice(0,300)));p.on('console',m=>{if(/^DBG/.test(m.text()))console.log(name,m.text())});p.on('console',m=>{if(m.type()==='error'&&!/404|favicon|ERR_|Failed to load resource/.test(m.text()))errs.push(name+' console: '+m.text())});
  await p.goto('http://localhost:5050/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}

const A=await person('Alice','alice@example.com'),B=await person('Bob','bob@example.com');
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector('[data-follow="'+A.uid+'"]',{timeout:15000});await B.p.click('[data-follow="'+A.uid+'"]');await B.p.waitForTimeout(1000);
await A.p.waitForTimeout(1500);
// Alice goes offline
await A.ctx.setOffline(true);await A.p.waitForTimeout(300);
ok(await A.p.$eval('#offbar',x=>!x.hidden),'offline banner shows');
// photo post offline
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');await A.p.fill('#cap','posted on a plane');
await A.p.click('#share');await A.p.waitForSelector('.post',{timeout:10000});
ok(/Saved on your phone/.test(await A.p.textContent('#toast')),'offline post saved: '+await A.p.textContent('#toast'));
await A.p.waitForFunction(()=>{const i=document.querySelector('.post img.shot');return i&&i.complete&&i.naturalWidth>0},null,{timeout:10000}).catch(()=>{});
ok(await A.p.$eval('.post img.shot',i=>i.naturalWidth)>0,'offline post shows its photo right away');
// photo dump offline
await A.p.click('.tabs [data-go=create]');await A.p.setInputFiles('#mfiles',[__dirname+'/fixtures/face.jpg',__dirname+'/fixtures/c0.png']);await A.p.waitForSelector('#mtrack img');await A.p.click('#share');
await A.p.waitForFunction(()=>document.querySelectorAll('.post').length>=2,null,{timeout:15000});ok(true,'offline photo dump saved');
// DM offline (two messages)
await A.p.click('.tabs [data-go=friends]');await A.p.click('.who[data-user="'+B.uid+'"]');await A.p.waitForSelector('[data-chat="'+B.uid+'"]');await A.p.click('[data-chat="'+B.uid+'"]');
await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','first offline msg');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(400);
await A.p.fill('#cf input','second offline msg');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(800);
await A.p.screenshot({path:SP+'off1.png'});
// close the app completely while still offline, reopen offline
await A.p.goto('http://localhost:5050/').catch(()=>{});await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForTimeout(1500);
ok((await A.p.$$('.post')).length>=2,'after reopening offline, the saved posts are still there');
ok((await B.p.$$('.post')).length===0,'friend does not see them yet');
// back online
await A.ctx.setOffline(false);await A.p.evaluate(()=>window.dispatchEvent(new Event('online')));
await A.p.waitForFunction(()=>/All caught up/.test(document.querySelector('#toast').textContent),null,{timeout:40000}).catch(()=>{});
ok(/All caught up/.test(await A.p.textContent('#toast')),'back online: '+await A.p.textContent('#toast'));
await B.p.goto('http://localhost:5050/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await B.p.waitForFunction(()=>document.querySelectorAll('.post').length>=2,null,{timeout:30000}).catch(()=>{});
ok((await B.p.$$('.post')).length>=2,'friend now sees both offline posts');
await B.p.waitForFunction(()=>[...document.querySelectorAll('.post img.shot')].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:20000}).catch(()=>{});
ok(await B.p.$$eval('.post img.shot',a=>a.length>0&&a.every(i=>i.naturalWidth>0)),'friend sees the photos from the offline posts');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector('[data-chat="'+A.uid+'"]',{timeout:15000});await B.p.click('[data-chat="'+A.uid+'"]');await B.p.waitForTimeout(2500);
const t=await B.p.textContent('#msgs');ok(t.includes('first offline msg')&&t.includes('second offline msg'),'friend gets both offline messages, in order: '+(t.indexOf('first')<t.indexOf('second')));
await B.p.screenshot({path:SP+'off2.png'});
log('errors:',JSON.stringify(errs.filter(e=>!/Could not reach Cloud Firestore|ERR_INTERNET/.test(e)),null,1));log(fails?fails+' FAILED':'ALL PASSED');
await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
