// Batch B: tags, mentions, comment likes and replies, archive, group albums.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5079);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5079/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice30@example.com'),B=await person('Bob','bob30@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const H=async(X,id)=>X.p.evaluate(async i=>(await (await window.claude.use('db')).doc('people/'+i).get()).data().handle,id);
const bh=await H(A,B.uid),ah=await H(A,A.uid);
const postOf=(X,cap)=>X.p.waitForFunction(c=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes(c)),cap,{timeout:20000});
const sel=cap=>`.post:has(.cap:text("${cap}"))`;
// ---- tag a friend in a post
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');await A.p.fill('#cap','beach day');
await A.p.click('#tagtog');await A.p.click(`[data-tagp="${bh}"]`);ok((await A.p.inputValue('#cap')).includes('@'+bh),'tag picker adds @username to the caption');
await A.p.screenshot({path:SP+'tag-picker.png'});
await A.p.click('#share');await postOf(A,'beach day');
ok(!!(await A.p.$(`.post .cap .mtn[data-user="${B.uid}"]`)),'tag shows as a link in the caption');
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('.tgh',{timeout:20000});ok(await B.p.$$eval('.tgrid button',x=>x.length)===1,'tagged post shows on the tagged friend’s profile');
await B.p.click('.tgrid button');await B.p.waitForSelector('.modal .post');ok((await B.p.textContent('.modal .post .cap')).includes('beach day'),'opens the tagged post');await B.p.keyboard.press('Escape');
// ---- mentions, comment likes and replies
await B.p.click('.tabs [data-go=feed]');await postOf(B,'beach day');await B.p.click('.post .cbtn');await B.p.waitForSelector('.post .cform');
await B.p.fill('.post .cform input',`so fun @${ah}!`);await B.p.press('.post .cform input','Enter');
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.post .cbtn');await A.p.click('.post .cbtn');
await A.p.waitForSelector(`.post .cm .mtn[data-user="${A.uid}"]`,{timeout:20000});ok(true,'@mention in a comment is a link');
await A.p.click('.post .cm .clk');await B.p.waitForFunction(()=>{const b=document.querySelector('.post .cm .clk');return b&&/1/.test(b.textContent)},null,{timeout:20000});ok(true,'comment like count reaches the commenter');
ok(await A.p.$eval('.post .cm .clk',b=>b.getAttribute('aria-pressed'))==='true','your like shows as pressed');
await A.p.click('.post .cm .crep');await A.p.waitForSelector('.crbar');ok((await A.p.inputValue('.post .cform input')).startsWith('@'+bh),'Reply fills in their @username');
await A.p.fill('.post .cform input',`@${bh} thank you!`);await A.p.press('.post .cform input','Enter');
await B.p.waitForSelector('.post .cm.rep',{timeout:20000});ok((await B.p.textContent('.post .cm.rep')).includes('thank you'),'reply shows under the comment');
ok(!(await A.p.$('.crbar')),'reply bar clears after sending');
await B.p.screenshot({path:SP+'comments.png'});
// ---- archive and restore
await A.p.click('.post .arcb');await toastHas(A,'Archived');
await B.p.waitForFunction(()=>![...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('beach day')),null,{timeout:20000});ok(true,'archived post disappears for friends');
const pdoc=await A.p.evaluate(async i=>(await (await window.claude.use('db')).doc('people/'+i).get()).data().posts.length,A.uid);ok(pdoc===0,'archived post is removed from the public profile doc');
await A.p.click('.tabs [data-go=me]');await A.p.click('#archtog');await A.p.waitForSelector('#archcard .ari');ok(true,'archive shows on your profile');
await A.p.screenshot({path:SP+'archive.png'});
await A.p.click('[data-unarch]');await toastHas(A,'Restored');await B.p.click('.tabs [data-go=me]');await B.p.click('.tabs [data-go=feed]');await postOf(B,'beach day');ok(true,'restored post is back for friends');
// ---- group album
await A.p.click('.tabs [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Beach crew');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.click('#gf .btn');await A.p.waitForSelector('#ghead',{timeout:10000});
await A.p.click('[data-cmenu]');await A.p.click('[data-galb]');await A.p.waitForSelector('#albm .album');
await A.p.setInputFiles('#galfile',[__dirname+'/fixtures/face.jpg',__dirname+'/fixtures/feed.png']);await toastHas(A,'Added 2 photos');
await A.p.waitForFunction(()=>document.querySelectorAll('#albm .ait').length===2,null,{timeout:20000});ok(true,'photos added to the group album');
await A.p.screenshot({path:SP+'album.png'});
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector('[data-group]',{timeout:15000});await B.p.click('[data-group]');await B.p.waitForSelector('#ghead');
await B.p.waitForFunction(()=>/group album/.test(document.querySelector('#msgs').textContent),null,{timeout:20000});ok(true,'the group gets a message about new album photos');
await B.p.click('[data-cmenu]');await B.p.click('[data-galb]');await B.p.waitForFunction(()=>document.querySelectorAll('#albm .ait').length===2,null,{timeout:20000});ok(true,'other members see the album');
ok(!(await B.p.$('#albm .adel')),'you can’t remove someone else’s photo');
await B.p.click('#albm .aimg');await B.p.waitForSelector('.pzoom');ok(true,'tap a photo to see it big');await B.p.click('.pzoom');
await A.p.click('#albm .adel');await toastHas(A,'Photo removed');await A.p.waitForFunction(()=>document.querySelectorAll('#albm .ait').length===1,null,{timeout:20000});ok(true,'you can remove your own photo');
await A.p.click('#albm .x');ok(!(await A.p.$('#albm')),'album closes');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
