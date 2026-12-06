// More stickers: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5065);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5065/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice16@example.com'),B=await person('Bob','bob16@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const NEWS=['moon','strawberry','icecream','donut','boba','ghost','mushroom','bunny','bear','frog','butterfly','bolt','fire','music','camera','gift','balloon','pizza','avocado','planet','paw','clover','slay','bff','lol','xoxo','vibes','hehe','noway','iconic','missu','bday'];
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=meadow]');await A.p.waitForSelector('#big');await A.p.click('[data-tray=s]');await A.p.waitForSelector('#sstrip');
const keys=await A.p.$$eval('#sstrip [data-stk]',b=>b.map(x=>x.dataset.stk));
ok(NEWS.every(k=>keys.includes(k)),'all '+NEWS.length+' new stickers are in the sticker tray ('+keys.length+' total)');
const imgs=await A.p.$$eval('#sstrip [data-stk] img',im=>im.map(i=>i.src));
await A.p.click('#sstrip [data-stk=bunny]');await A.p.click('#sstrip [data-stk=boba]');await A.p.click('#sstrip [data-stk=slay]');
ok((await A.p.$$('#stk .st')).length===3,'new stickers stick onto the photo');
await A.p.fill('#cap','sticker party');await A.p.click('#share');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('sticker party')),null,{timeout:20000}).then(()=>ok(true,'posted a photo with new stickers'),()=>ok(false,'posted a photo with new stickers'));
await A.p.screenshot({path:SP+'stk2.png'});
// chat sticker
await A.p.click('.tabs [data-go=chats]');await A.p.waitForTimeout(500);
await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:10000});await A.p.click(`[data-chat="${B.uid}"]`);
await A.p.waitForSelector('#stog',{timeout:10000});await A.p.click('#stog');await A.p.click('#stray [data-ms=frog]');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.bub img')].some(i=>/Froggy/.test(i.alt)),null,{timeout:15000}).then(()=>ok(true,'sent a new sticker in a chat'),()=>ok(false,'sent a new sticker in a chat'));
await A.p.evaluate(async([imgs,keys])=>{const N=imgs.length,C=8,c=document.createElement('canvas');c.width=C*100;c.height=Math.ceil(N/C)*100;const x=c.getContext('2d');x.fillStyle='#fdf3f7';x.fillRect(0,0,c.width,c.height);
  for(let i=0;i<N;i++){const im=new Image();im.src=imgs[i];await im.decode();x.drawImage(im,(i%C)*100+5,Math.floor(i/C)*100+5,90,90)}
  document.body.innerHTML='';document.body.style.margin=0;const o=new Image();o.src=c.toDataURL();document.body.appendChild(o);await o.decode()},[imgs.filter((s,i)=>NEWS.includes(keys[i])),keys.filter(k=>NEWS.includes(k))]);
await A.p.setViewportSize({width:800,height:400});await A.p.screenshot({path:SP+'stickers.png'});
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
