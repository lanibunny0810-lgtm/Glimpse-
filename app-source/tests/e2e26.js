// Batch 4: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5075);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5075/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice26@example.com'),B=await person('Bob','bob26@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

const C=await person('Cara','cara26@example.com');
await C.p.click('.tabs [data-go=friends]');await C.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await C.p.click(`[data-follow="${A.uid}"]`);
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${C.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${C.uid}"]`);await A.p.waitForTimeout(1000);
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const home=async X=>{await X.p.click('.tabs [data-go=feed]');await X.p.waitForTimeout(800)};
// ---- Close Friends story with a poll
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=city]');await A.p.waitForSelector('#big');
await A.p.click('#cfst');await A.p.waitForSelector(`[data-cfp="${B.uid}"]`);
ok(!!(await A.p.$(`[data-cfp="${C.uid}"]`)),'Close Friends picker lists your friends');
await A.p.click(`[data-cfp="${B.uid}"]`);await A.p.waitForFunction(b=>document.querySelector(`[data-cfp="${b}"]`).getAttribute('aria-pressed')==='true',B.uid,{timeout:8000});ok(true,'you can add someone to Close Friends');
await A.p.click('[data-sint=poll]');await A.p.fill('[data-si=q]','Pizza or tacos?');await A.p.fill('[data-si=a]','Pizza');await A.p.fill('[data-si=b]','Tacos');
await A.p.screenshot({path:SP+'cf-create.png',fullPage:true});
await A.p.click('#tostory');await toastHas(A,'Close Friends story');ok(true,'story added for Close Friends');
const cfDoc=await C.p.evaluate(async a=>{const db=await window.claude.use('db');const d=(await db.doc('people/'+a).get()).data();return (d.stories||[]).length},A.uid);
ok(cfDoc===0,'Close Friends story is not in the public profile');
const peek=await C.p.evaluate(async([a,c])=>{const db=await window.claude.use('db');try{await db.doc(`rposts/${a}/to/${a}`).get();return 'read'}catch(e){return 'blocked'}},[A.uid,C.uid]);
ok(peek==='blocked','others can’t read your Close Friends list');
await home(B);await B.p.waitForSelector(`.people [data-story="${A.uid}"] .ring.cf`,{timeout:15000});ok(true,'close friend sees a green story ring');
await home(C);await C.p.waitForTimeout(1500);ok(!(await C.p.$(`.people [data-story="${A.uid}"]`)),'someone not on the list doesn’t see the story');
await B.p.click(`.people [data-story="${A.uid}"]`);await B.p.waitForSelector('.sv .cfb');ok(true,'story says Close Friends');
await B.p.waitForSelector('.sv .spoll button');ok((await B.p.textContent('.sv .spoll')).includes('Pizza or tacos?'),'poll shows on the story');
await B.p.screenshot({path:SP+'cf-poll.png'});
await B.p.click('.sv .spoll button[data-i="1"]');await B.p.waitForSelector('.sv .spoll button[aria-pressed=true]');
ok((await B.p.textContent('.sv .spoll')).includes('Only Alice sees the results'),'after voting you see your choice');
await B.p.click('[data-sv=x]');
await home(A);await A.p.click(`.people [data-story="${A.uid}"]`);await A.p.waitForSelector('.sv .pres');
await A.p.waitForFunction(()=>/1 vote/.test(document.querySelector('.sv .spoll').textContent),null,{timeout:10000});
ok((await A.p.textContent('.sv .spoll')).includes('Bob')&&(await A.p.textContent('.sv .spoll')).includes('100%'),'owner sees results and who voted');
ok(!(await A.p.$('.sv [data-sv=hlpick]')),'Close Friends stories can’t go to public highlights');
await A.p.screenshot({path:SP+'cf-results.png'});await A.p.click('[data-sv=x]');
// ---- question story (for everyone)
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');
await A.p.click('[data-sint=ask]');await A.p.fill('[data-si=q]','What should I bake?');await A.p.click('#tostory');await toastHas(A,'Added to your story');
await home(C);await C.p.waitForSelector(`.people [data-story="${A.uid}"]`,{timeout:15000});await C.p.click(`.people [data-story="${A.uid}"]`);
await C.p.waitForSelector('#svask input');await C.p.fill('#svask input','cookies!');await C.p.press('#svask input','Enter');await toastHas(C,'Sent to Alice');
ok(true,'friend can answer a question');await C.p.click('[data-sv=x]').catch(()=>{});
await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${C.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${C.uid}"]`);
await A.p.waitForFunction(()=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes('What should I bake?')&&b.textContent.includes('cookies!')),null,{timeout:10000});ok(true,'answer arrives in your chat');
await A.p.click('.chead [data-go=chats]');
// ---- drafts
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=peaks]');await A.p.waitForSelector('#big');await A.p.fill('#cap','mountain day');
await A.p.click('#todraft');await toastHas(A,'Saved to your drafts');await A.p.waitForSelector('#drafts .draft');
ok((await A.p.textContent('#drafts')).includes('mountain day'),'draft shows on the Create screen');
await A.p.screenshot({path:SP+'drafts.png'});
await A.p.click('#drafts [data-dpost]');await toastHas(A,'Posted from your drafts');
await home(B);await B.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(c=>c.textContent.includes('mountain day')),null,{timeout:15000});ok(true,'posting a draft shares it with friends');
await A.p.click('.tabs [data-go=create]');ok(!(await A.p.$('#drafts')),'posted draft leaves the drafts list');
// ---- saved posts
const pst=await B.p.$('.post:has(.cap:text("mountain day"))');await (await pst.$('.svb')).click();await toastHas(B,'Saved!');
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('#savedcard');ok((await B.p.textContent('#savedcard h3')).includes('(1)'),'saved post counted on your profile');
await B.p.click('#savedtog');await B.p.waitForSelector('#savedcard .grid button');await B.p.click('#savedcard .grid button');await B.p.waitForSelector('.modal .post');ok(true,'saved post opens');
await B.p.click('.modal .x');
const leak=await A.p.evaluate(async b=>{const db=await window.claude.use('db');const d=(await db.doc('people/'+b).get()).data();return JSON.stringify(d).includes('|')},B.uid);
ok(!leak,'what you saved isn’t in your public profile');
await B.p.reload();await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('#savedcard');
ok((await B.p.textContent('#savedcard h3')).includes('(1)'),'saved posts are still there after reopening');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
