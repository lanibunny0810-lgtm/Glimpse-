// Blocking: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5058);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5058/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice11@example.com'),B=await person('Bob','bob11@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const C=await person('Carol','carol11@example.com');
await C.p.click('.tabs [data-go=friends]');await C.p.fill('#fsearch','alice');await C.p.click(`#fres [data-follow="${A.uid}"]`);await C.p.waitForTimeout(600);
// Alice posts + story; Bob comments and they chat
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=meadow]');await A.p.waitForSelector('#big');await A.p.fill('#cap','picnic');await A.p.click('#share');await A.p.waitForSelector('.post',{timeout:20000});
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=city]');await A.p.waitForSelector('#big');await A.p.click('#tostory');await A.p.waitForFunction(()=>/Added to your story/.test(document.querySelector('#toast').textContent),null,{timeout:20000});
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.post .cbtn',{timeout:20000});await B.p.click('.post .cbtn');await B.p.fill('.cform input','so cute!');await B.p.click('.cform .btn');await B.p.waitForTimeout(800);
await B.p.click('.tabs [data-go=chats]');await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#cf input');await B.p.fill('#cf input','hey alice');await B.p.press('#cf input','Enter');await B.p.waitForTimeout(1000);
await A.p.click('.tabs [data-go=feed]');await A.p.click('.post .cbtn');await A.p.waitForFunction(()=>/so cute/.test(document.querySelector('.cmts').textContent),null,{timeout:10000});ok(true,'before blocking, Alice sees Bob’s comment');
// Alice blocks Bob from his profile
await A.p.click(`.post .who[data-user="${A.uid}"]`).catch(()=>{});await A.p.click('.tabs [data-go=friends]');await A.p.click(`.who[data-user="${B.uid}"]`);await A.p.waitForSelector(`[data-block="${B.uid}"]`);
await A.p.click(`[data-block="${B.uid}"]`);ok((await A.p.textContent(`[data-block="${B.uid}"]`)).includes('Tap again'),'block asks to tap again');
await A.p.click(`[data-block="${B.uid}"]`);await A.p.waitForSelector(`[data-unblock="${B.uid}"]`);ok((await A.p.textContent('#main')).includes('You blocked @bob'),'Bob’s profile now says "You blocked @bob"');await A.p.screenshot({path:SP+'bl1.png'});
await A.p.click('.tabs [data-go=feed]');await A.p.click('.post .cbtn');await A.p.waitForTimeout(500);ok(!(await A.p.textContent('.post')).includes('so cute'),'Bob’s comment is hidden for Alice');
await A.p.click('.tabs [data-go=chats]');await A.p.waitForTimeout(500);ok(await A.p.$(`[data-chat="${B.uid}"]`)===null,'Bob’s chat is gone from Alice’s chats');
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector(`[data-unblock="${B.uid}"]`);ok((await A.p.textContent('#main')).includes('Blocked accounts (1)'),'Alice’s profile lists blocked accounts');
// Bob's side
await B.p.goto('http://localhost:5058/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.waitForTimeout(1500);
ok(await B.p.$('.post')===null,'Bob no longer sees Alice’s post');ok(await B.p.$(`[data-story="${A.uid}"]`)===null&&await B.p.$(`.people [data-user="${A.uid}"]`)===null,'Bob no longer sees Alice’s story or bubble');
await B.p.click('.tabs [data-go=friends]');await B.p.fill('#fsearch','alice');await B.p.waitForSelector('#fres .empty');ok(true,'Bob can’t find Alice in search');
await B.p.click('#fsx');await B.p.click('.tabs [data-go=chats]');await B.p.waitForTimeout(500);ok(await B.p.$(`[data-chat="${A.uid}"]`)===null,'Alice is gone from Bob’s chats');
await B.p.evaluate(()=>0);
// Carol is not affected
await C.p.click('.tabs [data-go=feed]');await C.p.waitForSelector('.post',{timeout:15000});ok(true,'other friends still see Alice’s post');
// unblock
await A.p.click(`[data-unblock="${B.uid}"]`);await A.p.waitForFunction(()=>!/Blocked accounts/.test(document.querySelector('#main').textContent),null,{timeout:10000});ok(true,'Unblock works');
await B.p.click('.tabs [data-go=friends]');await B.p.fill('#fsearch','alice');await B.p.waitForSelector(`#fres .who[data-user="${A.uid}"]`,{timeout:10000}).catch(async e=>{await B.p.screenshot({path:SP+'blB.png'});console.log('BTEXT',await B.p.evaluate(async a=>{const db=await window.claude.use('db');return JSON.stringify((await db.doc('people/'+a).get()).data().blocked)},A.uid));throw e});ok(true,'after unblocking, Bob can find Alice again');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
