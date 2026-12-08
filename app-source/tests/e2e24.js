// Safety: report, owner inbox, privacy, delete account: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5073);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5073/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice24@example.com'),B=await person('Bob','bob24@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const toastHas=(X,re,ms=8000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re.source,{timeout:ms});
// Alice posts something
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');await A.p.fill('#cap','my sunset');await A.p.click('#share');
await A.p.waitForFunction(()=>document.querySelectorAll('.post').length>0,null,{timeout:20000});
// wait until the post is really on the server (seen from Bob's phone) before Alice reloads
await B.p.waitForFunction(async a=>{const db=await window.claude.use('db');const d=(await db.doc('people/'+a).get()).data();return((d&&d.posts)||[]).length>0},A.uid,{timeout:20000,polling:500});
// Alice claims the owner role with the secret link
await A.p.goto('http://localhost:5073/?owner=1');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#claimown',{timeout:10000});ok(true,'secret owner link shows “Make me the owner”');
await A.p.click('#claimown');await A.p.waitForSelector('#repcard',{timeout:10000});ok((await A.p.textContent('#repcard')).includes('No reports'),'owner gets a Reports card');
await B.p.waitForTimeout(500);await B.p.click('.tabs [data-go=me]');ok(!(await B.p.$('#claimown'))&&!(await B.p.$('#repcard')),'nobody else sees owner tools');
const fake=await B.p.evaluate(async b=>{const db=await window.claude.use('db');try{await db.doc('admin/owner').set({uid:b,t:1});return'written'}catch(e){return e.code}},B.uid);
ok(/permission/.test(fake),'someone else can’t take over as owner: '+fake);
// Bob reports the post
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.post .rpt',{timeout:15000});ok(!(await A.p.$('.post .rpt')),'no report button on your own posts');
await B.p.click('.post .rpt');await B.p.waitForSelector('#rsheet');
await B.p.click('#rsheet input[value=danger]');ok(await B.p.isVisible('#rsheet .rdanger'),'“in danger” shows where to get help');
await B.p.click('#rsheet input[value=mean]');await B.p.fill('#rsheet textarea','not nice');await B.p.click('#rsheet .btn:not(.alt)');
await toastHas(B,/report was sent/);ok(true,'report sent');
await A.p.waitForFunction(()=>/\(1\)/.test(document.querySelector('#repcard h3').textContent),null,{timeout:10000});
const rc=await A.p.textContent('#repcard');ok(rc.includes('It’s mean or bullying')&&rc.includes('my sunset')&&rc.includes('not nice')&&rc.includes('@bob'),'owner sees the reason, the post caption and the note');
ok(!!(await A.p.$('#repcard .rimg')),'owner sees the reported picture');
await A.p.$eval('#repcard',e=>e.scrollIntoView());await A.p.screenshot({path:SP+'reports.png'});
const peek=await B.p.evaluate(async()=>{const db=await window.claude.use('db');try{await db.doc('reports/rabc123').get();return'read'}catch(e){return e.code}});
ok(/permission/.test(peek),'reports are private to the owner: '+peek);
await A.p.click('#repcard [data-rdis]');await A.p.waitForFunction(()=>/No reports/.test(document.querySelector('#repcard').textContent),null,{timeout:8000});ok(true,'owner can dismiss a report');
// report + block an account
await B.p.click('.tabs [data-go=friends]',{timeout:10000}).catch(async e=>{await B.p.screenshot({path:SP+'dbg-b.png'});console.log('DBG',await B.p.evaluate(()=>[...document.querySelectorAll('.modal,.sv,#rsheet,#callui,#gcui,.rsheet')].map(e=>e.className+'/'+e.id+'/'+e.hidden).join(',')));throw e});await B.p.waitForSelector(`[data-user="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-user="${A.uid}"]`);await B.p.waitForSelector('.phead');await B.p.click('[data-report^="account|"]');await B.p.waitForSelector('#rsheet');
await B.p.click('#rsheet input[value=spam]');await B.p.check('#rsheet [name=blk]');await B.p.screenshot({path:SP+'report-sheet.png'});await B.p.click('#rsheet .btn:not(.alt)');
await toastHas(B,/blocked/);ok(await B.p.waitForFunction(async a=>{const db=await window.claude.use('db');const me=(await window.claude.use('user'));return((await db.doc('people/'+await me.id()).get()).data().blocked||[]).includes(a)},A.uid,{timeout:10000,polling:500}).then(()=>true,()=>false),'“Also block” blocks them');
await A.p.waitForFunction(()=>/\(1\)/.test(document.querySelector('#repcard h3').textContent),null,{timeout:10000});ok((await A.p.textContent('#repcard')).includes('Spam'),'account report arrives');
// privacy page
const pp=await B.ctx.newPage();await pp.goto('http://localhost:5073/privacy.html');ok((await pp.textContent('h1')).includes('privacy policy'),'privacy policy page opens');await pp.close();
ok(!!(await A.p.$('a[href="privacy.html"]')),'profile links to the privacy policy');
// delete an account
const C=await person('Cara','cara24@example.com');
await C.p.click('.tabs [data-go=create]');await C.p.click('[data-scene=ocean]');await C.p.waitForSelector('#big');await C.p.click('#share');await C.p.waitForFunction(()=>document.querySelectorAll('.post').length>0,null,{timeout:20000});
const cimg=await C.p.evaluate(async()=>{const db=await window.claude.use('db');const u=await(await window.claude.use('user')).id();return(await db.doc('people/'+u).get()).data().posts[0].img});
await C.p.click('.tabs [data-go=me]');await C.p.click('#delopen');await C.p.waitForSelector('#delf');
await C.p.fill('#delf [name=h]','wrongname');await C.p.fill('#delf [name=pw]','sunshine123');await C.p.click('#delf .danger');await toastHas(C,/doesn’t match/);ok(true,'wrong username is refused');
await C.p.fill('#delf [name=h]','cara');await C.p.fill('#delf [name=pw]','nope-nope');await C.p.click('#delf .danger');await toastHas(C,/password isn’t right/,20000);ok(true,'wrong password is refused');
const ch=await C.p.getAttribute('#delf [name=h]','placeholder');await C.p.fill('#delf [name=h]',ch);await C.p.fill('#delf [name=pw]','sunshine123');await C.p.screenshot({path:SP+'delete.png'});await C.p.click('#delf .danger');
await C.p.waitForSelector('#auf',{timeout:30000});ok(true,'after deleting, you’re back at the sign-in screen');
await A.p.waitForTimeout(1500);
const gone=await A.p.evaluate(async([c,img])=>{const db=await window.claude.use('db');const p=await db.doc('people/'+c).get();const b=await db.doc('blobs/'+img.slice(7)).get();return[p.exists,b.exists]},[C.uid,cimg]);
ok(!gone[0]&&!gone[1],'profile and photos are deleted: '+JSON.stringify(gone));
await C.p.fill('#auf [name=email]','cara24@example.com');await C.p.fill('#auf [name=pw]','sunshine123');await C.p.click('#auf .btn');await C.p.waitForTimeout(2500);
ok(!!(await C.p.$('#auf'))&&!(await C.p.$('.tabs:not([hidden])')),'the sign-in itself is gone too');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
