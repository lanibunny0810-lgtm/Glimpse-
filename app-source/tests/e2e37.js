// Glimpse round 5: mood status, friend lists, photo map, memories slideshow, sticker maker, group stories, voice replies to stories.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5083);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},geolocation:{latitude:51.5074,longitude:-0.1278},permissions:['geolocation','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5083/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice37@example.com'),B=await person('Bob','bob37@example.com');
for(const [X,Y] of [[A,B],[B,A]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
const feed=async X=>{await X.p.click('.tabs [data-go=feed]');await X.p.waitForTimeout(300)};
const merge=(X,patch)=>X.p.evaluate(async([u,p])=>{const db=await window.claude.use('db');await db.doc('people/'+u).merge(p)},[X.uid,patch]);
const doc=(X,path)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const s=await db.doc(u).get();return s.exists?s.data():null},path||'people/'+X.uid);
const profileOf=async(X,u)=>{await X.p.click('.tabs [data-go=friends]');await X.p.waitForTimeout(300);await X.p.evaluate(u=>{const b=document.querySelector(`[data-user="${u}"]`);b&&b.click()},u);await X.p.waitForSelector('.phead',{timeout:10000})};
// ---- mood
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.moodc',{timeout:10000});
await A.p.click('[data-mood="😎"]');await A.p.waitForTimeout(400);await A.p.fill('#moodf [name=x]','on holiday');await A.p.click('#moodf .btn');await A.p.waitForTimeout(600);
{const d=await doc(A);ok(d.mood&&d.mood.e==='😎'&&d.mood.x==='on holiday','mood saved')}
ok(/😎/.test(await A.p.textContent('.phead h2')),'mood shows next to the name');
await profileOf(B,A.uid);await B.p.waitForFunction(()=>/😎/.test((document.querySelector('.phead h2')||{}).textContent||''),null,{timeout:15000});ok(true,'Bob sees Alice’s mood on her profile');
// ---- friend list + place on a post
await A.p.click('.tabs [data-go=create]');await A.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#cap',{timeout:15000});
await A.p.click('[data-aud=pick]');await A.p.click(`[data-audp="${B.uid}"]`);await A.p.click('[data-flsave]');await A.p.fill('#flf [name=n]','Besties');await A.p.click('#flf .btn');
await A.p.waitForFunction(()=>!!document.querySelector('[data-audfl="0"]'),null,{timeout:10000});
{const d=await doc(A,`rposts/${A.uid}/to/${A.uid}`);ok(d&&d.fl&&d.fl[0].n==='Besties'&&d.fl[0].m.includes(B.uid),'friend list saved privately')}
await A.p.click(`[data-audp="${B.uid}"]`);await A.p.waitForTimeout(200);await A.p.click('[data-audfl="0"]');await A.p.waitForTimeout(300);
ok(await A.p.getAttribute(`[data-audp="${B.uid}"]`,'aria-pressed')==='true','one tap on the list picks its people');
await A.p.click('[data-aud=all]');await A.p.waitForTimeout(200);
await A.p.fill('#ppl','Big Ben');await A.p.click('[data-plgeo]');await A.p.waitForFunction(()=>/Location added/.test((document.querySelector('[data-plgeo]')||{}).textContent||''),null,{timeout:10000});ok(true,'location added');
ok(await A.p.inputValue('#ppl')==='Big Ben','typed place kept after redraw');
await A.p.fill('#cap','sightseeing');await A.p.click('#share');await A.p.waitForSelector('.post .pltag',{timeout:20000});
{const p=(await doc(A)).posts[0];ok(p.pl&&p.pl.n==='Big Ben'&&p.pl.la===51.51&&p.pl.lo===-0.13,'place saved, rounded: '+JSON.stringify(p.pl))}
await profileOf(B,A.uid);await B.p.waitForSelector('.row [data-mapof]',{timeout:15000});await B.p.click('.row [data-mapof]');await B.p.waitForSelector('#mapm .mpin',{timeout:8000});
ok((await B.p.$$('#mapm .mpin')).length===1&&(await B.p.$$('#mapm .mtile')).length>0,'Bob sees the photo map with a pin');await B.p.screenshot({path:SP+'g37-map.png'});
await B.p.click('#mapm .mpin');await B.p.waitForTimeout(500);ok(!(await B.p.$('#mapm')),'tapping a pin opens the post');await B.p.keyboard.press('Escape');
// ---- memories
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('[data-mem]',{timeout:10000});await A.p.click('[data-mem]');await A.p.waitForSelector('#memv .memimg',{timeout:8000});
ok(/1 \/ 1/.test(await A.p.textContent('#memv .memn')),'slideshow plays the month');await A.p.waitForTimeout(1200);await A.p.screenshot({path:SP+'g37-mem.png'});
await A.p.click('[data-memx]');ok(!(await A.p.$('#memv')),'slideshow closes');
// ---- sticker maker
await profileOf(A,B.uid);await A.p.click(`.row [data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf',{timeout:10000});
await A.p.click('#stog');await A.p.click('[data-skmake]');await A.p.waitForSelector('#skm');await A.p.setInputFiles('#skfile',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#skc:not([hidden])',{timeout:8000});
{const r=await A.p.$eval('#skc',c=>{const b=c.getBoundingClientRect();return{x:b.left,y:b.top,w:b.width}});await A.p.mouse.move(r.x+r.w*.5+r.w*.3,r.y+r.w*.5);await A.p.mouse.down();
  for(let i=1;i<=40;i++){const a=i/40*Math.PI*2;await A.p.mouse.move(r.x+r.w*.5+Math.cos(a)*r.w*.3,r.y+r.w*.5+Math.sin(a)*r.w*.3)}await A.p.mouse.up()}
await A.p.click('[data-skcut]');await A.p.waitForSelector('#skprev:not([hidden])',{timeout:5000});ok(true,'cut out a sticker');await A.p.screenshot({path:SP+'g37-sticker.png'});
await A.p.click('[data-sksave]');await A.p.waitForFunction(()=>!document.querySelector('#skm'),null,{timeout:15000});
{const d=await doc(A);ok(d.stk&&d.stk.length===1&&/^\/_blob\//.test(d.stk[0].img),'sticker saved to my stickers')}
await A.p.click('#stog');await A.p.waitForSelector('[data-msk]',{timeout:8000});await A.p.click('[data-msk]');await A.p.waitForSelector('#msgs .mphoto.msk',{timeout:10000});ok(true,'sticker sent in the chat');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});ok(/😎/.test(await B.p.textContent(`.thread[data-chat="${A.uid}"]`)),'mood shows in the chat list');
await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#msgs .mphoto.msk',{timeout:15000});ok(true,'Bob gets the sticker');await B.p.screenshot({path:SP+'g37-chat.png'});await B.p.click('.chead .back');
// ---- group story + voice reply
await merge(A,{groups:{gs1:{name:'Crew',members:[B.uid],t:Date.now()}}});await A.p.waitForTimeout(800);
await A.p.click('.chead .back').catch(()=>{});await A.p.click('.tabs [data-go=create]');await A.p.setInputFiles('#file',__dirname+'/fixtures/face.jpg');await A.p.waitForSelector('#csel',{timeout:15000});
const key=await A.p.$eval('#csel option:nth-child(2)',o=>o.value);await A.p.selectOption('#csel',key);await A.p.click('#tostory');await A.p.waitForTimeout(1500);
{const s=(await doc(A)).stories;ok(s.length&&s[s.length-1].cs===key,'story saved with the group key')}
await feed(B);await B.p.waitForSelector(`[data-csring="${key}"]`,{timeout:15000});ok(true,'Bob sees the group story ring');await B.p.click(`[data-csring="${key}"]`);
await B.p.waitForSelector('.sv header .nm');ok(/Crew/.test(await B.p.textContent('.sv header .nm')),'story header names the group');await B.p.screenshot({path:SP+'g37-cs.png'});
await B.p.click('[data-sv=voice]');await B.p.waitForSelector('.sv .recbar',{timeout:8000});await B.p.waitForTimeout(1500);await B.p.click('#recsend');
await B.p.waitForFunction(async([a,b])=>{const db=await window.claude.use('db');const s=await db.doc(`dms/${b}/to/${a}`).get();return s.exists&&(s.data().m||[]).some(m=>m.text==='🎤 Replied to your story'&&m.a)},[A.uid,B.uid],{timeout:20000});ok(true,'voice reply to the story sent to Alice');
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log("CRASH",e.message.split("\n").slice(0,6).join(" / "));process.exit(1)});
