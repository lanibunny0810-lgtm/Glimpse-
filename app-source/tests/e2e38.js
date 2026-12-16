// Weekly recap and muting a chat. Batch D: weekly recap (quiet hours are tested in the worker unit test).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5088);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5088/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice38@example.com'),B=await person('Bob','bob38@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

globalThis.PG=[A.p,B.p];
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=peaks]');await A.p.waitForSelector('#big');await A.p.fill('#cap','mountain time');await A.p.click('#share');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('mountain time')),null,{timeout:20000});
await B.p.click('.tabs [data-go=me]');await B.p.click('.tabs [data-go=feed]');await B.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('mountain time')),null,{timeout:20000});
await B.p.click('.post .like');await B.p.click('.post .cbtn');await B.p.fill('.post .cform input','wow!');await B.p.press('.post .cform input','Enter');await B.p.waitForTimeout(1500);
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#myweek');
await A.p.waitForFunction(()=>true);await A.p.waitForTimeout(1500);await A.p.click('#myweek');await A.p.waitForSelector('#recapm .recap');
const nums=await A.p.$$eval('#recapm .rst b',x=>x.map(b=>+b.textContent));ok(nums[0]===1&&nums[1]===1&&nums[2]===1,'recap counts posts, likes and comments '+JSON.stringify(nums));
ok((await A.p.textContent('#recapm')).includes('Biggest fan: Bob'),'recap names your biggest fan');
ok(nums[3]===1,'recap counts new friends');
await A.p.screenshot({path:SP+'recap.png'});
await A.p.click('#recapm [data-open]');await A.p.waitForSelector('.modal .post');ok(!(await A.p.$('#recapm')),'tapping a post in the recap opens it');
await A.p.keyboard.press('Escape');await A.p.waitForTimeout(400);
// ---- mute a chat
await A.p.click('.tabs [data-go=friends]');await A.p.click(`.who[data-user="${B.uid}"]`);await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-chat="${B.uid}"]`);
await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','hi bob');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(800);
await A.p.click('[data-cmore]');await A.p.click('[data-cmute]');await A.p.waitForFunction(()=>/Muted/.test(document.querySelector('#toast').textContent),null,{timeout:15000});
const mu=await A.p.evaluate(async me=>{const d=(await (await window.claude.use('db')).doc('rposts/'+me+'/to/'+me).get()).data();return d&&d.mu},A.uid);ok(Array.isArray(mu)&&mu.includes(B.uid),'muting saves the chat in your private settings '+JSON.stringify(mu));
ok(await A.p.getAttribute('[data-cmute]','aria-pressed')==='true','mute button shows it is on');
await A.p.click('.chead .back');await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${B.uid}"]`);ok((await A.p.textContent(`[data-chat="${B.uid}"]`)).includes('🔕'),'muted chat shows 🔕 in the chat list');
await A.p.screenshot({path:SP+'muted.png'});
await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');if(!(await A.p.$('[data-cmute]')))await A.p.click('[data-cmore]');await A.p.click('[data-cmute]');await A.p.waitForFunction(()=>/back on/.test(document.querySelector('#toast').textContent),null,{timeout:15000});
const mu2=await A.p.evaluate(async me=>(await (await window.claude.use('db')).doc('rposts/'+me+'/to/'+me).get()).data().mu,A.uid);ok(!mu2.includes(B.uid),'unmute removes it');
await A.p.click('.chead .back');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
