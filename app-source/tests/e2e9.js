// Frames, music on photos, post viewers, read receipts: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5056);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5056/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice9@example.com'),B=await person('Bob','bob9@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const px=(p,sel)=>p.evaluate(async sel=>{const im=document.querySelector(sel);await new Promise(r=>{if(im.complete&&im.naturalWidth)r();else im.onload=r});const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);
  const at=(fx,fy)=>Array.from(x.getImageData(Math.round(fx*c.width),Math.round(fy*c.height),1,1).data).slice(0,3);return{edge:at(.03,.5),mid:at(.5,.5),top:at(.5,.03)}},sel);
// 1) photo with Hearts frame + music
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');
await A.p.click('[data-tray=r]');await A.p.waitForSelector('#frstrip [data-frame=hearts]');await A.p.waitForTimeout(400);
ok(await A.p.$eval('#frstrip img[data-fr=hearts]',i=>i.src.startsWith('data:image')),'frame thumbnails are drawn');
await A.p.click('[data-frame=hearts]');await A.p.waitForSelector('.frov');ok(true,'frame shows on the photo preview');await A.p.screenshot({path:SP+'fr1.png'});
await A.p.click('[data-tray=m]');await A.p.click('[data-tune=bubble]');await A.p.waitForFunction(()=>document.querySelector('[data-tune=bubble]').getAttribute('aria-pressed')==='true',null,{timeout:20000});
ok(await A.p.$('#psnd')!==null,'music preview button appears on photos');
await A.p.fill('#cap','beach day');await A.p.click('#share');await A.p.waitForSelector('.post .car .snd',{timeout:40000});ok(true,'photo posts with a song');
ok((await A.p.textContent('.post .mutag')).includes('Bubblegum'),'song name shows on the post');
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector('.post .car img.shot',{timeout:20000});
const c1=await px(B.p,'.post .car img.shot');ok(c1.edge[0]>200&&c1.edge[1]<235&&c1.mid[2]>c1.mid[0],'hearts frame is baked into the photo (edge '+c1.edge+' / middle '+c1.mid+')');
await B.p.click('.post .car .snd');await B.p.waitForTimeout(1200);ok((await B.p.getAttribute('.post .car .snd','aria-label'))==='Turn music off','friend can play the song on the photo');
await B.p.click('.post .car .snd');await B.p.screenshot({path:SP+'fr2.png'});
// 2) post viewers: Bob has looked at the post for a while
await A.p.waitForFunction(()=>{const b=document.querySelector('.post [data-pv] span');return b&&b.textContent==='1'},null,{timeout:20000}).then(()=>ok(true,'Alice sees 👁 1 on her post'),()=>ok(false,'Alice sees 👁 1 on her post'));
await A.p.click('.post [data-pv]');await A.p.waitForSelector('.pvm .vlist');ok((await A.p.textContent('.pvm')).includes('Bob'),'list shows Bob saw it');await A.p.screenshot({path:SP+'pv1.png'});
await A.p.click('.pvm .x');
const C=await person('Carol','carol9@example.com');
ok(await C.p.evaluate(async([a,b])=>{const db=await window.claude.use('db');try{await db.doc(`pv/${a}/v/${b}`).get();return'READ'}catch(e){return e.code}},[A.uid,B.uid])==='permission_denied','other people can’t see who saw your posts');
// 3) video with a frame
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-opencam=video]');await A.p.waitForSelector('#camc');await A.p.waitForTimeout(1000);
await A.p.click('#camshot');await A.p.waitForTimeout(2000);await A.p.click('#camshot');await A.p.waitForSelector('#vcan',{timeout:15000});await A.p.waitForTimeout(600);
await A.p.click('[data-tray=r]');await A.p.click('[data-frame=film]');await A.p.waitForSelector('.frov');await A.p.click('#share');
await A.p.waitForFunction(()=>document.querySelectorAll('.post').length>=2,null,{timeout:40000});
ok(true,'video with frame posted');
const poster=await A.p.$eval('.post video.shot',v=>v.poster);await A.p.evaluate(u=>{const i=new Image();i.id='pchk';i.src=u;document.body.append(i)},poster);
const c3=await px(A.p,'#pchk');ok(c3.top[0]<60&&c3.top[1]<60,'film frame is baked into the video ('+c3.top+')');
// 4) read receipts
await A.p.goto('http://localhost:5056/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await A.p.click('.tabs [data-go=chats]');await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','did you see my post?');await A.p.press('#cf input','Enter');
await A.p.waitForSelector('#msgs .seen',{timeout:10000});ok((await A.p.textContent('#msgs .seen')).includes('Sent'),'shows "Sent ✓" before it is read');
await B.p.click('.tabs [data-go=chats]');await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-chat="${A.uid}"]`);await B.p.waitForSelector('#msgs .bub',{timeout:15000});
await A.p.waitForFunction(()=>/Seen/.test((document.querySelector('#msgs .seen')||{}).textContent||''),null,{timeout:15000}).then(()=>ok(true,'turns into "Seen ✓✓" when Bob reads it'),()=>ok(false,'turns into "Seen ✓✓" when Bob reads it'));
await A.p.screenshot({path:SP+'rr1.png'});
await A.p.click('[data-go=chats]');await A.p.waitForSelector('.thread');ok((await A.p.textContent('.thread')).includes('Seen'),'chat list shows Seen too');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
