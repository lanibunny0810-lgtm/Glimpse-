// Batch 5: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5076);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5076/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice27@example.com'),B=await person('Bob','bob27@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const reopen=async X=>{await X.p.reload();await X.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await X.p.waitForTimeout(1200)};
// ---- profile look
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.phead');await A.p.click('#edit');await A.p.waitForSelector('#ef');
await A.p.setInputFiles('#bnfile',__dirname+'/fixtures/feed.png');await toastHas(A,'Banner looks great');
await A.p.waitForSelector('.phero');ok(true,'banner picture shows on your profile');
await A.p.click('[data-psel=uke]');await toastHas(A,'Profile song set');
await A.p.click('[data-nf=fancy]');await toastHas(A,'Name style saved');
await A.p.waitForFunction(()=>/Snell|Brush/.test(document.querySelector('.phead .pname').getAttribute('style')||''),null,{timeout:8000});ok(true,'name uses the chosen font');
await A.p.screenshot({path:SP+'look-edit.png',fullPage:true});
await B.p.click('.tabs [data-go=friends]');await B.p.click(`[data-user="${A.uid}"]`).catch(()=>{});await B.p.waitForSelector('.phead');
await B.p.waitForSelector('.phero',{timeout:10000});ok(true,'friends see your banner');
ok((await B.p.textContent('#psong')).includes('Sunny Strum'),'friends see your profile song');
await B.p.click('#psong');await B.p.waitForFunction(()=>document.querySelector('#psong').getAttribute('aria-pressed')==='true',null,{timeout:20000});ok(true,'tapping the song plays it');
await B.p.screenshot({path:SP+'look-profile.png'});
await B.p.click('#psong');await B.p.waitForFunction(()=>document.querySelector('#psong').getAttribute('aria-pressed')==='false');ok(true,'tapping again stops it');
// ---- friendship date
await B.p.waitForTimeout(3500);
const s=await B.p.evaluate(async([a,b])=>{const db=await window.claude.use('db');return[((await db.doc('people/'+a).get()).data().since||{})[b],((await db.doc('people/'+b).get()).data().since||{})[a]]},[A.uid,B.uid]);
ok(s[0]>0&&s[1]>0,'both friends get a friendship date '+JSON.stringify(s));
ok((await B.p.textContent('.since')).includes('Friends since'),'profile says when you became friends');
// pretend you became friends exactly a year ago today
const yr=new Date();yr.setFullYear(yr.getFullYear()-1);yr.setHours(9,0,0,0);
for(const [X,o] of [[A,B.uid],[B,A.uid]])await X.p.evaluate(async([me,o,t])=>{const db=await window.claude.use('db');const d=(await db.doc('people/'+me).get()).data();d.since={...(d.since||{}),[o]:t};await db.doc('people/'+me).set(d)},[X.uid,o,yr.getTime()]);
await reopen(A);await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.anniv:not(.wrapc):not(.coinv):not(.bday)',{timeout:10000});
ok((await A.p.textContent('.anniv:not(.wrapc):not(.coinv):not(.bday)')).includes('1 year')&&(await A.p.textContent('.anniv:not(.wrapc):not(.coinv):not(.bday)')).includes('Bob'),'feed celebrates 1 year of friendship');
await A.p.screenshot({path:SP+'anniv.png'});
await A.p.click('.anniv:not(.wrapc) [data-anx]');await A.p.waitForTimeout(300);ok(!(await A.p.$('.anniv:not(.wrapc):not(.coinv):not(.bday)')),'you can hide the card');
await reopen(A);await A.p.click('.tabs [data-go=feed]');await A.p.waitForTimeout(800);ok(!(await A.p.$('.anniv:not(.wrapc):not(.coinv):not(.bday)')),'hidden card stays hidden today');
await B.p.click('.tabs [data-go=friends]');await B.p.click(`[data-user="${A.uid}"]`).catch(()=>{});await B.p.waitForSelector('.since');
ok((await B.p.textContent('.since')).includes('1 year'),'profile shows how long you’ve been friends');
// remove banner
await A.p.click('.tabs [data-go=me]');await A.p.click('#edit');await A.p.waitForSelector('#nobanner');await A.p.click('#nobanner');await toastHas(A,'Banner removed');
await A.p.waitForFunction(()=>!document.querySelector('.phero'));ok(true,'banner can be removed');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
