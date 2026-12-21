// Map as a bottom tab.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5096);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5096/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice48@example.com'),B=await person('Bob','bob48@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
const tabs=await A.p.$$eval('.tabs button',bs=>bs.map(b=>b.dataset.go));ok(tabs.join()==='feed,friends,create,map,chats,me','Map tab is in the bottom bar '+tabs);
// Bob adds a place; Alice sees the dot on the Map tab
await B.p.click('.tabs [data-go=map]');await B.p.waitForSelector('#spm.sptab');
ok(await B.p.getAttribute('.tabs [data-go=map]','aria-current')==='true','Map tab is highlighted while open');
ok(await B.p.isVisible('.tabs'),'bottom bar stays visible on the map');
const box=await B.p.evaluate(()=>{const m=document.querySelector('#spm').getBoundingClientRect(),t=document.querySelector('.tabs').getBoundingClientRect();return[m.bottom,t.top]});ok(box[0]<=box[1]+1,'map sits above the bottom bar '+box);
await B.p.click('[data-spadd]');for(let i=0;i<10;i++)await B.p.click('[data-spz="1"]');await B.p.fill('#spn','Sunny Park');await B.p.click('#spf .btn:not(.alt)');await B.p.waitForSelector('[data-spedit]');
await A.p.waitForSelector('#mdot:not([hidden])',{timeout:20000}).then(()=>ok(true,'new place dot shows on the Map tab'),()=>ok(false,'new place dot shows on the Map tab'));
await A.p.click('.tabs [data-go=map]');await A.p.waitForSelector('#spm');ok(await A.p.isHidden('#mdot'),'dot goes away once the map is open');
await A.p.waitForFunction(()=>document.querySelector('#spl').textContent.includes('Sunny Park'),null,{timeout:15000});ok(true,'friend’s place shows on the map tab');
await A.p.click('.tabs [data-go=map]');ok(await A.p.$('#spm')!==null,'tapping Map again keeps it open');
await A.p.click('.tabs [data-go=chats]');await A.p.waitForTimeout(300);ok(await A.p.$('#spm')===null&&await A.p.getAttribute('.tabs [data-go=chats]','aria-current')==='true','another tab closes the map and goes there');
await B.p.screenshot({path:SP+'e2e48-maptab.png'});
// opening tab setting
await A.p.click('.tabs [data-go=me]');ok(await A.p.$('#lktab option[value=map]')!==null||await A.p.$('[data-lkopen],#lookcard')!==null,'look card present');
await A.p.evaluate(()=>{});
ok(errs.length===0,'no page errors '+JSON.stringify(errs));
console.log(fails?`FAILED ${fails}`:'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.log('CRASH '+e.message.slice(0,1500));process.exit(1)});
