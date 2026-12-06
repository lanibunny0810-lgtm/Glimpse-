// Pinned posts: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5062);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5062/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice13@example.com'),B=await person('Bob','bob13@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const mk=async(scene,cap)=>{await A.p.click('.tabs [data-go=create]');await A.p.click(`[data-scene=${scene}]`);await A.p.waitForSelector('#big');await A.p.fill('#cap',cap);const n=await A.p.$$eval('.post',x=>x.length).catch(()=>0);await A.p.click('#share');await A.p.waitForFunction(c=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes(c)),cap,{timeout:20000})};
await mk('sunset','one');await mk('ocean','two');await mk('city','three');await mk('meadow','four');
const postBtn=(cap,sel)=>A.p.locator('.post',{hasText:cap}).locator(sel);
await postBtn('one','[data-pin]').click();await A.p.waitForFunction(()=>/Pinned/.test(document.querySelector('#toast').textContent));ok(true,'pin button pins a post');
ok(await postBtn('one','[data-pin]').getAttribute('aria-pressed')==='true','pin button shows it is pinned');
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.grid button');
const first=await A.p.$eval('.grid button',b=>b.getAttribute('aria-label'));ok(/pinned/.test(first)&&await A.p.$('.grid button:first-child .pinb')!==null,'pinned post shows first with a 📌');
await A.p.click('.grid button:first-child');await A.p.waitForSelector('.modal .post');ok((await A.p.textContent('.modal .post')).includes('one'),'the first grid post is the oldest one (pinned)');await A.p.click('.modal .x');
await A.p.screenshot({path:SP+'pin1.png'});
await B.p.click('.tabs [data-go=friends]');await B.p.fill('#fsearch','alice');await B.p.click(`#fres .who[data-user="${A.uid}"]`);await B.p.waitForSelector('.grid button');
ok(await B.p.$('.grid button:first-child .pinb')!==null,'friends see the pinned post first too');
await A.p.click('.tabs [data-go=feed]');for(const c of ['two','three'])await postBtn(c,'[data-pin]').click();await A.p.waitForTimeout(300);
await postBtn('four','[data-pin]').click();await A.p.waitForFunction(()=>/up to 3/.test(document.querySelector('#toast').textContent));ok(true,'only 3 posts can be pinned');
await postBtn('two','[data-pin]').click();await A.p.waitForFunction(()=>/Unpinned/.test(document.querySelector('#toast').textContent));ok(true,'tap again to unpin');
const del=postBtn('one','.del');await del.click();await del.click();await A.p.waitForTimeout(800);
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.grid button');ok((await A.p.$$('.grid .pinb')).length===1,'deleting a pinned post removes the pin');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
