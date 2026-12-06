// Highlights: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5054);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5054/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
global.PA=null;const A=await person('Alice','alice7@example.com');PA=A.p;const B0=0,B=await person('Bob','bob7@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const post=async(scene)=>{await A.p.goto('http://localhost:5054/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.click('.tabs [data-go=create]');await A.p.click(`[data-scene=${scene}]`);await A.p.waitForSelector('#big');await A.p.click('#tostory');await A.p.waitForFunction(()=>/Added to your story/.test(document.querySelector('#toast').textContent),null,{timeout:20000})};
await post('sunset');
// Alice: profile shows "+ New" highlight bubble; tapping it opens her story with a hint
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('[data-newhl]');await A.p.click('[data-newhl]');await A.p.waitForSelector('.sv [data-sv=hlpick]');ok(true,'"+ New" opens your story with the Highlight button');
await A.p.click('[data-sv=hlpick]');await A.p.waitForSelector('#hlnew');await A.p.screenshot({path:SP+'hl1.png'});
await A.p.fill('#hlnew input','Summer ☀️');await A.p.click('#hlnew button');await A.p.waitForFunction(()=>/Added to “Summer/.test(document.querySelector('#toast').textContent),null,{timeout:10000});ok(true,'new highlight created');
await A.p.click('[data-sv=x]');await A.p.waitForSelector('.hls [data-hl]',{timeout:10000});ok((await A.p.textContent('.hls')).includes('Summer'),'highlight shows on Alice’s profile');
// second story added to the existing highlight
await post('ocean');await A.p.click(`.people [data-story="${A.uid}"]`);await A.p.waitForSelector('.sv');
await A.p.waitForFunction(()=>document.querySelectorAll('.sv .bars i').length===2);
await A.p.click('[data-sv=hlpick]');await A.p.waitForSelector('.hlpick [data-sv=hladd]');await A.p.click('.hlpick [data-sv=hladd]');await A.p.waitForFunction(()=>/Added to “Summer/.test(document.querySelector('#toast').textContent),null,{timeout:10000});ok(true,'added a second story to the same highlight');
await A.p.click('[data-sv=x]');
// stories expire, highlight stays (and its photos still load)
await A.p.evaluate(async u=>{const db=await window.claude.use('db');const r=db.doc('people/'+u);const d=(await r.get()).data();d.stories=d.stories.map(x=>({...x,t:Date.now()-25*3600e3}));await r.set(d)},A.uid);
await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForTimeout(4000);
const d=await A.p.evaluate(async u=>{const db=await window.claude.use('db');const x=(await db.doc('people/'+u).get()).data();return{st:(x.stories||[]).length,hl:(x.highlights||[]).map(h=>h.items.length)}},A.uid);
ok(d.st===0&&d.hl[0]===2,'stories expired but the highlight keeps both ('+JSON.stringify(d)+')');
await B.p.click('.tabs [data-go=friends]');await B.p.click(`.who[data-user="${A.uid}"]`);await B.p.waitForSelector('.hls [data-hl]',{timeout:15000});ok(true,'friend sees the highlight on Alice’s profile');
await B.p.click('.hls [data-hl]');await B.p.waitForSelector('.sv img');
await B.p.waitForFunction(()=>{const i=document.querySelector('.sv img');return i&&i.complete&&i.naturalWidth>0},null,{timeout:15000}).then(()=>ok(true,'highlight photo still loads after the story expired'),()=>ok(false,'highlight photo still loads after the story expired'));
ok((await B.p.textContent('.sv header')).includes('Summer'),'viewer shows the highlight name');await B.p.screenshot({path:SP+'hl2.png'});
await B.p.waitForSelector('.sv',{state:'detached',timeout:15000});ok(true,'highlight plays through and closes');
// Alice removes one, then deletes the highlight
await A.p.click('.tabs [data-go=me]');await A.p.click('.hls [data-hl]');await A.p.waitForSelector('[data-sv=hlrm]');await A.p.screenshot({path:SP+'hl3.png'});
await A.p.click('[data-sv=hlrm]');await A.p.click('[data-sv=hlrm]');await A.p.waitForFunction(()=>document.querySelectorAll('.sv .bars i').length===1,null,{timeout:10000});ok(true,'remove takes one story off the highlight');
await A.p.click('[data-sv=hldel]');await A.p.click('[data-sv=hldel]');await A.p.waitForSelector('.sv',{state:'detached'});await A.p.waitForTimeout(500);
ok(await A.p.$('.hls [data-hl]')===null,'delete highlight removes it from the profile');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n').slice(0,3).join(' / '));await PA.screenshot({path:SP+'crashA.png'}).catch(()=>{});process.exit(1)});
