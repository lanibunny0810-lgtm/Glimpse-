// Stories: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5053);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5053/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice6@example.com'),B=await person('Bob','bob6@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

// Alice: "Add story" bubble -> create -> photo -> Add to story
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('[data-newstory]');await A.p.click('[data-newstory]');
await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');await A.p.click('[data-f=Sparkle]').catch(()=>{});await A.p.fill('#cap','sunset vibes');
await A.p.click('#tostory');await A.p.waitForSelector(`.people [data-story="${A.uid}"]`,{timeout:20000});
ok(await A.p.$$eval('.post',x=>x.length)===0,'story is not added to the normal feed');
ok((await A.p.textContent('.people button')).includes('Your story'),'Alice sees "Your story"');

// Bob sees Alice's story ring (unseen), opens it
await B.p.click('.tabs [data-go=feed]');await B.p.waitForSelector(`.people [data-story="${A.uid}"] .ring:not(.seen)`,{timeout:20000});ok(true,'friend sees a colourful ring on Alice');
await B.p.click(`.people [data-story="${A.uid}"]`);await B.p.waitForSelector('.sv img',{timeout:10000});
await B.p.waitForFunction(()=>{const i=document.querySelector('.sv img');return i&&i.complete&&i.naturalWidth>0},null,{timeout:15000}).catch(()=>{});
ok(await B.p.$eval('.sv img',i=>i.naturalWidth)>0,'story photo loads');ok((await B.p.textContent('.sv .scap'))==='sunset vibes','caption shows');
await B.p.waitForTimeout(1500);await B.p.screenshot({path:SP+'st1.png'});
const w1=await B.p.$eval('.sv .bars b',x=>parseFloat(x.style.width));ok(w1>10&&w1<90,'progress bar moves ('+Math.round(w1)+'%)');
await B.p.waitForSelector('.sv',{state:'detached',timeout:9000});ok(true,'story closes by itself after 5 seconds');
await B.p.waitForSelector(`.people [data-story="${A.uid}"] .ring.seen`,{timeout:5000});ok(true,'ring turns grey after watching');

// Bob replies
await B.p.click(`.people [data-story="${A.uid}"]`);await B.p.waitForSelector('#svr input');await B.p.fill('#svr input','so pretty!');await B.p.press('#svr input','Enter');
await B.p.waitForTimeout(1000);ok(await B.p.$('.sv')!==null,'typing a reply pauses the story (still open)');
await B.p.click('[data-sv=x]');await B.p.waitForSelector('.sv',{state:'detached'});
await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${B.uid}"]`);
await A.p.waitForFunction(()=>document.querySelector('#msgs')&&document.querySelector('#msgs').textContent.includes('Replied to your story: so pretty!'),null,{timeout:15000}).then(()=>ok(true,'Alice gets the story reply in her chat'),()=>ok(false,'Alice gets the story reply in her chat'));

// Alice: video story from the live camera
await A.p.goto('http://localhost:5053/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-opencam=video]');await A.p.waitForSelector('#camc');await A.p.waitForTimeout(1000);
await A.p.click('#camshot');await A.p.waitForTimeout(2200);await A.p.click('#camshot');await A.p.waitForSelector('#vcan',{timeout:15000});await A.p.waitForTimeout(800);
await A.p.click('#tostory');await A.p.waitForFunction(()=>/Added to your story/.test(document.querySelector('#toast').textContent),null,{timeout:40000});ok(true,'video story added');
await B.p.waitForSelector(`.people [data-story="${A.uid}"] .ring:not(.seen)`,{timeout:20000});ok(true,'new story makes the ring colourful again');
await B.p.click(`.people [data-story="${A.uid}"]`);await B.p.waitForSelector('.sv video',{timeout:10000});ok(true,'opens at the first unwatched story (the video)');
await B.p.waitForFunction(()=>{const v=document.querySelector('.sv video');return v&&v.readyState>=2&&v.currentTime>0},null,{timeout:15000}).then(()=>ok(true,'story video plays'),()=>ok(false,'story video plays'));
await B.p.screenshot({path:SP+'st2.png'});
await B.p.click('.sv .tapl');await B.p.waitForSelector('.sv img');ok(true,'tap left goes back to the photo');
await B.p.click('[data-sv=x]');

// Alice deletes the photo story
await A.p.click('.tabs [data-go=feed]');await A.p.click(`.people [data-story="${A.uid}"]`);await A.p.waitForSelector('[data-sv=del]');await A.p.screenshot({path:SP+'st3.png'});
await A.p.click('[data-sv=del]');await A.p.click('[data-sv=del]');await A.p.waitForFunction(()=>document.querySelectorAll('.sv .bars i').length===1&&!!document.querySelector('.sv video'),null,{timeout:10000});ok(true,'delete (two taps) removes the story');
await A.p.click('[data-sv=x]').catch(()=>{});

// 24h expiry
const age=()=>A.p.evaluate(async u=>{const db=await window.claude.use('db');const r=db.doc('people/'+u);const d=(await r.get()).data();d.stories=d.stories.map(x=>({...x,t:Date.now()-25*3600e3}));await r.set(d)},A.uid);await age();
await B.p.waitForSelector(`.people [data-user="${A.uid}"]`,{timeout:15000});ok(await B.p.$(`.people [data-story="${A.uid}"]`)===null,'stories older than 24 hours disappear for friends');
await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForTimeout(3500);
ok(await A.p.evaluate(async u=>{const db=await window.claude.use('db');return((await db.doc('people/'+u).get()).data().stories||[]).length},A.uid)===0,'expired stories are cleaned up');
ok(await A.p.$('.people [data-newstory]')!==null,'Alice is back to "Add story"');

// Keep option: a kept story stays after 24 hours
await A.p.click('[data-newstory]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');await A.p.click('#keepst');
ok((await A.p.textContent('#keepst')).includes('stays'),'keep toggle switches to "stays until you delete it"');
await A.p.click('#tostory');await A.p.waitForFunction(()=>/stays until you delete it/.test(document.querySelector('#toast').textContent),null,{timeout:20000});ok(true,'kept story posted');
await age();await B.p.waitForTimeout(1500);await B.p.waitForSelector(`.people [data-story="${A.uid}"]`,{timeout:15000});ok(true,'kept story still shows after 24 hours');
await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForTimeout(3500);
ok(await A.p.evaluate(async u=>{const db=await window.claude.use('db');return((await db.doc('people/'+u).get()).data().stories||[]).length},A.uid)===1,'kept story is not cleaned up');
await A.p.click(`.people [data-story="${A.uid}"]`);await A.p.waitForSelector('[data-sv=keep]');ok((await A.p.textContent('.sv header')).includes('kept'),'viewer says it stays');
await A.p.screenshot({path:SP+'st4.png'});
await A.p.click('[data-sv=keep]');await A.p.click('[data-sv=keep]');await A.p.waitForSelector('.sv',{state:'detached',timeout:10000});
await B.p.waitForSelector(`.people [data-user="${A.uid}"]`,{timeout:15000});ok(true,'un-keeping an old story makes it disappear');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
