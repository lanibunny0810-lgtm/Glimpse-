// Round 9: playlist, bucket list, question box, journal, place comments + plans, Secret Santa, Glimpse time, time capsules.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5094);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5094/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice46@example.com'),B=await person('Bob','bob46@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const FX=path.join(__dirname,'fixtures');
const send=async(X,t)=>{await X.p.fill('#cf input',t);await X.p.press('#cf input','Enter');await X.p.waitForTimeout(400)};
const bub=(X,t)=>X.p.waitForFunction(t=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes(t)),t,{timeout:30000});
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==','base64');
for(const X of [A,B]){await X.ctx.route('https://tile.openstreetmap.org/**',r=>r.fulfill({status:200,contentType:'image/png',body:PNG}));X.p.on('dialog',d=>d.accept())}
const prof=async(X,Y)=>{await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-user="${Y.uid}"]`,{timeout:15000});await X.p.locator(`[data-user="${Y.uid}"]:visible`).first().click();await X.p.waitForTimeout(300)};
const me=X=>X.p.evaluate(()=>window.glimpseR9());
// ---- playlist
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#plsf');await A.p.fill('#plsf [name=s]','Golden Hour');await A.p.fill('#plsf [name=a]','JVKE');await A.p.click('#plsf .btn');
await A.p.waitForFunction(()=>document.querySelector('.plscard').textContent.includes('Golden Hour'));ok(true,'song added to my playlist');
await prof(B,A);await B.p.waitForSelector('.plscard',{timeout:15000});ok((await B.p.getAttribute('.plscard a','href')).includes('open.spotify.com/search/Golden%20Hour%20JVKE'),'friend sees the playlist with a Spotify link');
// ---- bucket list
await A.p.fill('#bkf [name=x]','Watch the sunrise');await A.p.click('#bkf .btn');await A.p.waitForFunction(()=>document.querySelector('.bkcard').textContent.includes('Watch the sunrise'));
await B.p.waitForSelector('[data-bkme]',{timeout:15000});await B.p.click('[data-bkme]');await B.p.waitForSelector('[data-bkme][aria-pressed=true]');
await A.p.waitForFunction(()=>document.querySelector('.bkcard').textContent.includes('Bob'),null,{timeout:15000});ok(true,'owner sees who said me too');
await A.p.click('[data-bkdone]');await A.p.click('[data-bkfin]');await A.p.waitForSelector('.bki.done');ok(true,'ticked off the bucket list');
// ---- question box
await B.p.waitForSelector('#qbf');await B.p.fill('#qbf [name=x]','What is your favourite food?');await B.p.click('#qbf .btn');await toastHas(B,'Question sent');
await A.p.waitForFunction(()=>document.querySelector('#qbox').textContent.includes('favourite food'),null,{timeout:15000});ok(true,'question shows in my question box');
const st0=(await me(A)).me.stories.length;await A.p.click('[data-qbans]');await A.p.fill('#qbaf [name=a]','Pizza, always!');await A.p.click('#qbaf .btn');await toastHas(A,'added to your story');
const m1=await me(A);ok(m1.me.stories.length===st0+1&&m1.me.qbd.length===1,'answer goes on my story and the question is done');
ok(!(await A.p.textContent('#qbox')).includes('favourite food'),'answered question leaves the box');
// ---- journal
await A.p.click('[data-jrnew]');await A.p.click('[data-jrm="😊"]');await A.p.fill('#jrx','Had the best day at the beach');await A.p.click('#jrf button.btn:not(.alt)');await toastHas(A,'journal');
await A.p.waitForFunction(()=>document.querySelector('.jrl')&&document.querySelector('.jrl').textContent.includes('best day'),null,{timeout:10000});
const jm=await me(A);ok(jm.jr.length===1&&jm.jr[0].m==='😊','journal entry saved privately');ok(!JSON.stringify(jm.me).includes('best day'),'journal is not on the public profile');
ok(!(await B.p.$('.jrcard')),'friends never see the journal card');
// ---- places: comments and Let's go
await A.p.evaluate(()=>{});await A.p.click('.tabs [data-go=feed]');await A.p.click('.spfeed');await A.p.waitForSelector('[data-spadd]');await A.p.click('[data-spadd]');
await A.p.click('[data-spz="1"]');for(let i=0;i<9;i++)await A.p.click('[data-spz="1"]');await A.p.fill('#spn','Rosie’s Ice Cream');await A.p.click('#spf .btn:not(.alt)');await A.p.waitForSelector('[data-spedit]');
await B.p.click('.tabs [data-go=feed]');await B.p.click('.spfeed');await B.p.waitForSelector('#spl [data-spsel]',{timeout:15000});await B.p.click('#spl [data-spsel]');await B.p.waitForSelector('#spci');
await B.p.fill('#spci','the mint one is the best!!');await B.p.click('#spcf .btn');await B.p.waitForFunction(()=>document.querySelector('.spcm').textContent.includes('mint one'));
await A.p.waitForFunction(()=>document.querySelector('.spcm')&&document.querySelector('.spcm').textContent.includes('mint one'),null,{timeout:15000});ok(true,'place comments show for the owner');
await B.p.click('[data-spplan]');await B.p.waitForSelector(`.spgom [data-spgoto="dm:${A.uid}"]`);await B.p.click(`.spgom [data-spgoto="dm:${A.uid}"]`);
await B.p.waitForSelector('#plf',{timeout:10000});ok(await B.p.inputValue('#plf [name=n]')==='Go to Rosie’s Ice Cream'&&await B.p.inputValue('#plf [name=w]')==='Rosie’s Ice Cream','Let’s go opens a plan in the chat, filled in');
await B.p.fill('#plf [name=d]','2027-01-05T15:00');await B.p.click('#plf .btn');await bub(A,'Go to Rosie').catch(()=>{});
await B.p.waitForFunction(()=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent.includes('Go to Rosie')),null,{timeout:15000});ok(true,'plan sent');
await B.p.click('.chead .back');await A.p.click('[data-spx]');
// ---- Secret Santa in a group
const C=await person('Cara','cara46@example.com');
for(const [X,Y] of [[C,A],[A,C],[C,B],[B,C]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');await A.p.fill('#gf [name=name]','Santa crew');
await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');await A.p.waitForSelector('#ghead',{timeout:10000});
await A.p.click('#ghead [data-todgo]');await A.p.waitForSelector('#ssf');await A.p.fill('#ssf [name=b]','$10');await A.p.fill('#ssf [name=d]','2026-12-24');await A.p.click('#ssf .btn');
await A.p.waitForSelector('.ssc',{timeout:15000});ok((await A.p.textContent('.ssc')).includes('$10'),'Secret Santa card shows the budget');
for(const X of [B,C]){await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector('[data-group]',{timeout:20000});await X.p.click('[data-group]');await X.p.waitForSelector('.ssc [data-ssjoin]',{timeout:20000})}
const wl={A:'books',B:'hair clips',C:'stickers'};
for(const [k,X] of [['A',A],['B',B],['C',C]]){await X.p.click('.ssc [data-ssjoin]');await X.p.fill('.ssjf input',wl[k]);await X.p.click('.ssjf .btn');await X.p.waitForTimeout(600)}
await A.p.waitForSelector('.ssc [data-ssdraw]',{timeout:20000});await A.p.click('.ssc [data-ssdraw]');
const got={};for(const [k,X] of [['A',A],['B',B],['C',C]]){await X.p.waitForSelector('.ssc [data-ssshow]',{timeout:20000});await X.p.click('.ssc [data-ssshow]');await X.p.waitForSelector('.ssme b');await X.p.waitForFunction(()=>/books|hair clips|stickers/.test(document.querySelector('.ssme').textContent),null,{timeout:15000}).catch(()=>{});got[k]=[await X.p.textContent('.ssme b'),await X.p.textContent('.ssme')]}
const names=Object.values(got).map(g=>g[0]);ok(new Set(names).size===3&&!['A','B','C'].some(k=>got[k][0].startsWith({A:'Alice',B:'Bob',C:'Cara'}[k])),'everyone got someone else, nobody got themselves '+JSON.stringify(names));
ok(Object.values(got).every(g=>/books|hair clips|stickers/.test(g[1])),'you see your person’s wishlist '+JSON.stringify(got));
await C.p.screenshot({path:SP+'e2e46-santa.png'});await C.ctx.close();
await A.p.click('.chead .back').catch(()=>{});await B.p.click('.chead .back').catch(()=>{});
// ---- Glimpse time: jump the clock to today's surprise hour
const mh=(await me(A)).momHour;ok(mh>=10&&mh<=20,'surprise hour is 10 am–8 pm');
const at=new Date();at.setHours(mh,5,0,0);for(const X of [A,B])await X.p.clock.setSystemTime(at);
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.momc.live [data-mogo]',{timeout:10000});await B.p.click('[data-mogo]');
await B.p.setInputFiles('#file',FX+'/face.jpg');await B.p.waitForSelector('#cap',{timeout:15000});ok((await B.p.textContent('.pext2')).includes('Glimpse time'),'editor says it’s a Glimpse time post');
await B.p.fill('#cap','doing homework');await B.p.click('#share');await B.p.waitForFunction(()=>[...document.querySelectorAll('.post')].some(p=>p.textContent.includes('doing homework')&&p.textContent.includes('📸 Glimpse time')),null,{timeout:20000});ok(true,'Glimpse time post is tagged');
await A.p.click('.tabs [data-go=friends]');await A.p.click('.tabs [data-go=feed]');await A.p.waitForTimeout(1500);
ok(!(await A.p.textContent('#main')).includes('doing homework'),'friends’ Glimpse is hidden until you post yours');
ok((await A.p.textContent('.momc')).includes('1 friend has shared'),'card says a friend has shared');
// ---- time capsule
await A.p.click('.tabs [data-go=me]');await A.p.click('[data-tcnew]');await A.p.fill('#tcf [name=x]','Hi future me!');
const tm=new Date(at.getTime()+864e5),tms=tm.getFullYear()+'-'+String(tm.getMonth()+1).padStart(2,'0')+'-'+String(tm.getDate()).padStart(2,'0');
await A.p.fill('#tcf [name=op]',tms);await A.p.selectOption('#tcf [name=w]','1');await A.p.click('#tcf button.btn:not(.alt)');await A.p.waitForSelector('.tccard .tcl');
ok(!(await A.p.textContent('.tccard')).includes('Hi future me'),'sealed capsule stays locked, even for me');
await prof(B,A);await B.p.waitForSelector('.tcfl',{timeout:15000});ok(true,'friends see a capsule is coming');
const later=new Date(at.getTime()+2*864e5);for(const X of [A,B])await X.p.clock.setSystemTime(later);
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.tcfeed',{timeout:15000});ok((await B.p.textContent('.tcfeed')).includes('Hi future me'),'opened capsule shows in friends’ feed');
await B.p.click('[data-tcseen]');ok(!(await B.p.$('.tcfeed')),'can close the opened capsule card');
await A.p.click('.tabs [data-go=feed]');await A.p.click('.tabs [data-go=me]');await A.p.waitForFunction(()=>document.querySelector('.tccard .tcc'),null,{timeout:10000});ok((await A.p.textContent('.tccard')).includes('Hi future me'),'opened capsule shows on my profile');
await A.p.screenshot({path:SP+'e2e46-alice.png',fullPage:true});
ok(errs.length===0,'no page errors '+errs.join(' | '));
await b.close();srv.close();console.log(fails?'FAILED '+fails:'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
