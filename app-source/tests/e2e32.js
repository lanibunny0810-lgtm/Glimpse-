// New photo filters and stickers, On this day, countdowns and shared albums.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5078);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch();const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5078/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice32@example.com'),B=await person('Bob','bob32@example.com'),C=await person('Cara','cara32@example.com');
for(const [X,Y] of [[A,B],[B,A],[A,C],[C,A]]){await X.p.click('.tabs [data-go=friends]');await X.p.waitForSelector(`[data-follow="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-follow="${Y.uid}"]`);await X.p.waitForTimeout(500)}
// ---- new filters and stickers are in the editor
await A.p.click('.tabs [data-go=create]');await A.p.setInputFiles('#mfiles',[__dirname+'/fixtures/face.jpg']);await A.p.waitForSelector('#strip [data-f]',{timeout:15000});
for(const f of['Lavender','Mint','Lemonade','Sunset','Film','Snowfall'])ok(!!(await A.p.$(`#strip [data-f="${f}"]`)),'filter '+f);
await A.p.click('#strip [data-f="Film"]');await A.p.waitForTimeout(400);
await A.p.click('[data-tray=s]');
await A.p.waitForSelector('#sstrip',{timeout:5000}).catch(()=>{});
if(await A.p.$('#sstrip')){for(const k of['cupcake','rocket','dino','cake','gn'])ok(!!(await A.p.$(`#sstrip [data-stk="${k}"]`)),'sticker '+k);await A.p.click('#sstrip [data-stk="dino"]')}
else ok(false,'sticker tray');
await A.p.screenshot({path:SP+'g32-editor.png'});
// ---- On this day: a post from a year ago today
await A.p.click('.tabs [data-go=feed]');await A.p.waitForTimeout(1500);
const img=await A.p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=60;const x=c.getContext('2d');x.fillStyle='#f8a';x.fillRect(0,0,60,60);return c.toDataURL('image/jpeg',.7)});
await A.p.evaluate(async([me,img])=>{const db=await window.claude.use('db'),d=(await db.doc('people/'+me).get()).data(),t=new Date();t.setFullYear(t.getFullYear()-1);
  await db.doc('people/'+me).merge({posts:[...(d.posts||[]),{id:'old1',img,filter:'Original',cap:'a year ago',t:t.getTime()}]})},[A.uid,img]);
await A.p.waitForSelector('.otd',{timeout:15000});ok(/1 year ago/.test(await A.p.textContent('.otd')),'On this day card: 1 year ago');
await A.p.screenshot({path:SP+'g32-otd.png'});
await A.p.click('.otd [data-open]');await A.p.waitForSelector('.modal .x');ok(true,'tapping a memory opens the post');await A.p.click('.modal .x');
await A.p.click('#otdx');await A.p.waitForTimeout(300);ok(!(await A.p.$('.otd')),'On this day can be hidden for today');
// ---- countdowns
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#cdf');
const ds=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
await A.p.fill('#cdf [name=n]','Beach trip');await A.p.fill('#cdf [name=d]',ds(5));await A.p.click('#cdf .btn');
await A.p.waitForFunction(()=>/Beach trip[\s\S]*5 days/.test(document.querySelector('.cdc').textContent),null,{timeout:10000});ok(true,'countdown shows 5 days');
await A.p.fill('#cdf [name=n]','My birthday');await A.p.fill('#cdf [name=d]','2001-'+ds(1).slice(5));await A.p.check('#cdf [name=y]');await A.p.click('#cdf .btn');
await A.p.waitForFunction(()=>/My birthday[\s\S]*Tomorrow/.test(document.querySelector('.cdc').textContent),null,{timeout:10000});ok(true,'yearly countdown: birthday tomorrow');
{const t=await A.p.textContent('.cdc');ok(t.indexOf('My birthday')<t.indexOf('Beach trip'),'soonest first')}
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-user="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-user="${A.uid}"]`);
await B.p.waitForFunction(()=>/Beach trip/.test((document.querySelector('.cdc')||{}).textContent||''),null,{timeout:15000});ok(true,'friends see your countdowns');
ok(!(await B.p.$('#cdf')),'friends can’t edit them');
// ---- shared albums
await A.p.waitForSelector('#albnew');await A.p.click('#albnew');await A.p.fill('#albf [name=n]','Beach day');await A.p.check(`#albf [name=m][value="${B.uid}"]`);await A.p.click('#albf .btn');
await A.p.waitForSelector('.modal.albm h2',{timeout:15000});ok(/Beach day/.test(await A.p.textContent('.modal.albm h2')),'album made and opened');
await A.p.setInputFiles('#albfile',[__dirname+'/fixtures/face.jpg',__dirname+'/fixtures/feed.png']);
await A.p.waitForFunction(()=>document.querySelectorAll('.albm .albi').length===2,null,{timeout:30000});ok(true,'owner adds 2 photos');
const albId=await A.p.evaluate(()=>{const b=document.querySelector('#albcard [data-album]');return b?b.dataset.album:''});ok(!!albId,'album listed on the owner’s profile');
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('[data-album]',{timeout:15000});ok(/2 photos/.test(await B.p.textContent('#albcard')),'member sees the album with 2 photos');
await B.p.click('[data-album]');await B.p.waitForSelector('.modal.albm .albi');ok(!(await B.p.$('#albkill')),'member can’t delete the album');
ok((await B.p.$$('.albm [data-albdel]')).length===0,'member can’t remove others’ photos');
await B.p.setInputFiles('#albfile',[__dirname+'/fixtures/c0.png']);
await A.p.waitForFunction(()=>document.querySelectorAll('.albm .albi').length===3,null,{timeout:30000});ok(true,'member’s photo shows up for the owner live');
await B.p.waitForFunction(()=>document.querySelectorAll('.albm [data-albdel]').length===1,null,{timeout:15000});ok(true,'member can remove their own photo');
await A.p.screenshot({path:SP+'g32-album.png'});
await C.p.click('.tabs [data-go=me]');await C.p.waitForSelector('#albcard');ok(!(await C.p.$('[data-album]')),'people not in the album don’t see it');
const peek=await C.p.evaluate(async id=>{const db=await window.claude.use('db');try{await db.doc('albums/'+id).get();return'read'}catch(e){return'denied'}},albId);
ok(peek==='denied','rules: outsiders can’t read an album');
await A.p.click('#albpeople');await A.p.check(`.albm #albf [name=m][value="${C.uid}"]`);await A.p.click('.albm #albf .btn');
await C.p.waitForSelector('[data-album]',{timeout:15000});ok(true,'owner can add people later');
await B.p.click('#albleave');await B.p.waitForFunction(()=>!document.querySelector('[data-album]'),null,{timeout:15000});ok(true,'member can leave');
const hack=await C.p.evaluate(async([id,me])=>{const db=await window.claude.use('db');try{await db.doc('albums/'+id).merge({o:me});return'ok'}catch(e){return'denied'}},[albId,C.uid]);
ok(hack==='denied','rules: members can’t take over an album');
await A.p.click('#albkill');await A.p.click('#albkill');await C.p.waitForFunction(()=>!document.querySelector('[data-album]'),null,{timeout:15000});ok(true,'owner deletes it for everyone');
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log("CRASH",e.message.split("\n").slice(0,6).join(" / "));process.exit(1)});
