// Choose who sees a post: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5059);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5059/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice12@example.com'),B=await person('Bob','bob12@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const C=await person('Carol','carol12@example.com');
await C.p.click('.tabs [data-go=friends]');await C.p.fill('#fsearch','alice');await C.p.click(`#fres [data-follow="${A.uid}"]`);await C.p.waitForTimeout(800);
await A.p.goto('http://localhost:5059/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
// restricted post for Bob only
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=peaks]');await A.p.waitForSelector('#big');
ok(await A.p.getAttribute('[data-aud=all]','aria-pressed')==='true','"Everyone" is picked by default');
await A.p.click('[data-aud=pick]');await A.p.waitForSelector(`[data-audp="${B.uid}"]`);ok(await A.p.$(`[data-audp="${C.uid}"]`)!==null,'followers show up in the list');
await A.p.click(`[data-audp="${B.uid}"]`);ok((await A.p.textContent('#main')).includes('Only 1 person'),'shows "Only 1 person (and you) will see this post"');
await A.p.screenshot({path:SP+'au1.png',fullPage:true});
await A.p.fill('#cap','secret mountain');await A.p.click('#share');
await A.p.waitForFunction(()=>/Posted for 1 person/.test(document.querySelector('#toast').textContent),null,{timeout:20000}).then(()=>ok(true,'posted for 1 person'),()=>ok(false,'posted for 1 person'));
await A.p.waitForSelector('.post .audtag',{timeout:10000});ok((await A.p.textContent('.post .audtag')).includes('1 person'),'Alice sees "1 person" tag on her post');
// everyone post
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');ok(await A.p.getAttribute('[data-aud=all]','aria-pressed')==='true','next post goes back to Everyone');await A.p.fill('#cap','public sunset');await A.p.click('#share');await A.p.waitForFunction(()=>document.querySelectorAll('.post').length===2,null,{timeout:20000});
// Bob sees both, Carol only the public one
await B.p.goto('http://localhost:5059/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await B.p.waitForFunction(()=>document.querySelectorAll('.post').length===2,null,{timeout:20000}).then(()=>ok(true,'Bob sees both posts'),()=>ok(false,'Bob sees both posts'));
ok((await B.p.textContent('#main')).includes('secret mountain')&&!(await B.p.$('.post .audtag')),'Bob sees the chosen-people post (without the list of who else)');
await C.p.goto('http://localhost:5059/');await C.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await C.p.waitForSelector('.post',{timeout:20000});await C.p.waitForTimeout(1500);
ok((await C.p.$$('.post')).length===1&&!(await C.p.textContent('#main')).includes('secret mountain'),'Carol only sees the public post');
await C.p.click(`.post .who[data-user="${A.uid}"]`);await C.p.waitForSelector('.grid');ok((await C.p.$$('.grid button')).length===1,'Carol sees 1 post on Alice’s profile');
const peek=await C.p.evaluate(async([a,b])=>{const db=await window.claude.use('db');const r=[];for(const p of [`rposts/${a}/to/${b}`,`rposts/${a}/to/${a}`]){try{await db.doc(p).get();r.push('READ')}catch(e){r.push(e.code)}}return r.join(',')},[A.uid,B.uid]);
ok(peek==='permission_denied,permission_denied','Carol can’t read the hidden post even with code ('+peek+')');
const forge=await C.p.evaluate(async([a,c])=>{const db=await window.claude.use('db');try{await db.doc(`rposts/${a}/to/${c}`).set({p:[]});return'WROTE'}catch(e){return e.code}},[A.uid,C.uid]);ok(forge==='permission_denied','no one can write posts as Alice');
// Bob likes it
const idx=await B.p.$$eval('.post',ps=>ps.findIndex(p=>p.textContent.includes('secret mountain')));
await B.p.locator('.post').nth(idx).locator('.like').click();await B.p.waitForTimeout(800);
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post')].some(p=>p.textContent.includes('secret mountain')&&p.querySelector('.like span').textContent==='1'),null,{timeout:15000}).then(()=>ok(true,'Alice sees Bob’s like'),()=>ok(false,'Alice sees Bob’s like'));
// Alice deletes it
const ai=await A.p.$$eval('.post',ps=>ps.findIndex(p=>p.textContent.includes('secret mountain')));const del=A.p.locator('.post').nth(ai).locator('.del');await del.click();await del.click();
await B.p.waitForFunction(()=>document.querySelectorAll('.post').length===1,null,{timeout:15000}).then(()=>ok(true,'deleted post disappears for Bob'),()=>ok(false,'deleted post disappears for Bob'));
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
