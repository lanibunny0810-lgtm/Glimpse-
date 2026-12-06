// Story viewers: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5055);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5055/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
global.PA=null;const A=await person('Alice','alice8@example.com');PA=A.p;const B0=0,B=await person('Bob','bob8@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);



const post=async(scene)=>{await A.p.goto('http://localhost:5055/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.click('.tabs [data-go=create]');await A.p.click(`[data-scene=${scene}]`);await A.p.waitForSelector('#big');await A.p.click('#tostory');await A.p.waitForFunction(()=>/Added to your story/.test(document.querySelector('#toast').textContent),null,{timeout:20000})};
await post('sunset');
await A.p.click(`.people [data-story="${A.uid}"]`);await A.p.waitForSelector('[data-sv=views]');ok((await A.p.textContent('[data-sv=views]')).trim()==='👁 0','own story starts at 0 viewers');
ok(/h left/.test(await A.p.textContent('.sv header time')),'time left moved to the top');
// Bob watches while Alice has her story open: the count updates live
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector(`.people [data-story="${A.uid}"]`,{timeout:20000});await B.p.click(`.people [data-story="${A.uid}"]`);await B.p.waitForSelector('.sv img');
await A.p.waitForFunction(()=>/👁 1$/.test((document.querySelector('[data-sv=views]')||{}).textContent||''),null,{timeout:15000}).then(()=>ok(true,'Alice sees "1 viewer" appear live'),()=>ok(false,'Alice sees "1 viewer" appear live'));
await A.p.click('[data-sv=views]');await A.p.waitForSelector('.vlist');ok((await A.p.textContent('.vlist')).includes('Bob'),'viewer list shows Bob');
await A.p.screenshot({path:SP+'vw1.png'});
const before=await A.p.evaluate(()=>getComputedStyle(document.querySelector('.sv .bars b')).width);await A.p.waitForTimeout(1200);
ok(before===await A.p.evaluate(()=>getComputedStyle(document.querySelector('.sv .bars b')).width),'story pauses while the viewer list is open');
await A.p.click('.hlpick [data-sv=hlcancel]');await A.p.click('[data-sv=x]');
// Carol (another friend) cannot see who viewed Alice's story
const C=await person('Carol','carol8@example.com');
const peek=await C.p.evaluate(async([a,b])=>{const db=await window.claude.use('db');try{const s=await db.doc(`stv/${a}/v/${b}`).get();return 'READ '+JSON.stringify(s.data())}catch(e){return e.code}},[A.uid,B.uid]);
ok(peek==='permission_denied','other people can’t see who viewed ('+peek+')');
const forge=await C.p.evaluate(async([a,b])=>{const db=await window.claude.use('db');try{await db.doc(`stv/${a}/v/${b}`).set({s:{x:1}});return 'WROTE'}catch(e){return e.code}},[A.uid,B.uid]);
ok(forge==='permission_denied','no one can fake a view for someone else ('+forge+')');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n').slice(0,3).join(' / '));await PA.screenshot({path:SP+'crashA.png'}).catch(()=>{});process.exit(1)});
