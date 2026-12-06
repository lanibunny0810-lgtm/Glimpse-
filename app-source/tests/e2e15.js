// More filters: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5064);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5064/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice15@example.com'),B=await person('Bob','bob15@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const NEWF=['Peachy','Golden Hour','Retro','Faded','Silver','Bubblegum','Ocean','Neon','Starry','Petals','Confetti','Bubbles','Pixel','Glow'];
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');
const names=await A.p.$$eval('#strip button',b=>b.map(x=>x.dataset.f));
ok(NEWF.every(n=>names.includes(n)),'all 14 new filters are in the filter strip ('+names.length+' filters total)');
const shots=[];let prev=await A.p.getAttribute('#big','src');let allChanged=true;
for(const n of NEWF){await A.p.click(`#strip [data-f="${n}"]`);await A.p.waitForTimeout(150);const src=await A.p.getAttribute('#big','src');if(src===prev||!src.startsWith('data:image/jpeg'))allChanged=false;prev=src;shots.push(src)}
ok(allChanged,'every new filter changes the photo');
const thumbsOk=await A.p.$$eval('#strip button img',im=>im.every(i=>i.complete&&i.naturalWidth>0));ok(thumbsOk,'every filter has a preview picture');
await A.p.evaluate(async([shots,names])=>{const c=document.createElement('canvas');c.width=4*200;c.height=4*230;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.font='bold 20px sans-serif';x.textAlign='center';x.fillStyle='#000';
  for(let i=0;i<shots.length;i++){const im=new Image();im.src=shots[i];await im.decode();const cx=(i%4)*200,cy=Math.floor(i/4)*230;x.drawImage(im,cx+5,cy+5,190,190);x.fillText(names[i],cx+100,cy+218)}
  document.body.innerHTML='';const o=new Image();o.src=c.toDataURL();o.id='grid';document.body.appendChild(o);await o.decode()},[shots,NEWF]);
await A.p.setViewportSize({width:800,height:920});await A.p.screenshot({path:SP+'filters.png',clip:{x:0,y:0,width:800,height:920}});await A.p.setViewportSize({width:420,height:860});
await A.p.goto('http://localhost:5064/');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=ocean]');await A.p.waitForSelector('#big');await A.p.click('#strip [data-f="Golden Hour"]');await A.p.fill('#cap','golden');await A.p.click('#share');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post')].some(p=>p.textContent.includes('golden')&&p.textContent.includes('Golden Hour')),null,{timeout:20000}).then(()=>ok(true,'posted with the Golden Hour filter'),()=>ok(false,'posted with the Golden Hour filter'));
await B.p.click('.tabs [data-go=feed]');await B.p.waitForFunction(()=>[...document.querySelectorAll('.post')].some(p=>p.textContent.includes('Golden Hour')),null,{timeout:20000}).then(()=>ok(true,'friend sees the filtered post'),()=>ok(false,'friend sees the filtered post'));
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
