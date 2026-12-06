// More colour themes: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5066);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5066/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice17@example.com'),B=await person('Bob','bob17@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const NEWT={burgundy:'rgb(18, 10, 12)',navyblack:'rgb(6, 8, 15)',navywhite:'rgb(255, 255, 255)',navygold:'rgb(11, 21, 51)',blackwhite:'rgb(255, 255, 255)',blackpink:'rgb(11, 11, 13)'};
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');await A.p.fill('#cap','theme test');await A.p.click('#share');
await A.p.waitForFunction(()=>document.querySelectorAll('.post').length>0,null,{timeout:20000});
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.themes');
ok(Object.keys(NEWT).every(async k=>true)&&(await A.p.$$eval('.themes [data-pal]',b=>b.map(x=>x.dataset.pal))).filter(k=>k in NEWT).length===6,'all 6 new themes are in the theme picker');
const bg=()=>A.p.evaluate(()=>{const c=document.createElement('div');c.style.background='var(--paper)';document.body.appendChild(c);const v=getComputedStyle(c).backgroundColor;c.remove();return v});
let allOk=true;const shots=[];
for(const [k,col] of Object.entries(NEWT)){await A.p.click(`.themes [data-pal=${k}]`);await A.p.waitForTimeout(300);const b=await bg();if(!b.includes(col)){allOk=false;console.log('bg',k,b)}
  await A.p.click('.tabs [data-go=feed]');await A.p.waitForTimeout(400);shots.push(await A.p.screenshot({type:'png'}));await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.themes')}
ok(allOk,'each new theme changes the whole background');
await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:10000});await A.p.click(`[data-chat="${B.uid}"]`);await A.p.fill('#cf input','navy gold?');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(800);await A.p.screenshot({path:SP+'theme-chat.png'});
await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForTimeout(500);
ok((await bg()).includes(NEWT.blackpink),'theme stays after reopening the app');
const meta=await A.p.$eval('meta[name=theme-color]',m=>m.content);ok(meta==='#0b0b0d','phone status bar colour follows the theme ('+meta+')');
await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('.themes');await A.p.click('.themes [data-pal=strawberry]');await A.p.waitForTimeout(300);
ok(await A.p.evaluate(()=>!document.documentElement.dataset.theme&&!document.documentElement.style.getPropertyValue('--paper')),'going back to Strawberry restores the normal look');
await B.p.goto('http://localhost:5066/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.waitForTimeout(800);
ok(!(await B.p.evaluate(()=>document.documentElement.dataset.theme)),'a friend’s app keeps their own theme');
// one picture with all six
const fs2=require('fs');const imgs=shots.map(b=>'data:image/png;base64,'+b.toString('base64'));
await A.p.setViewportSize({width:1260,height:860});
await A.p.evaluate(async imgs=>{document.body.innerHTML='';document.body.style.cssText='margin:0;background:#888;display:flex';for(const s of imgs){const i=new Image();i.src=s;i.style.cssText='width:210px;height:430px;object-fit:cover;object-position:top';document.body.appendChild(i);await i.decode()}},imgs);
await A.p.screenshot({path:SP+'themes.png',clip:{x:0,y:0,width:1260,height:430}});
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
