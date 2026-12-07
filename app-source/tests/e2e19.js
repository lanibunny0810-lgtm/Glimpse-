// Typing bubbles: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5068);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5068/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice19@example.com'),B=await person('Bob','bob19@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const typVis=p=>p.evaluate(()=>!!document.querySelector('#msgs .bub.typing'));
const waitTyp=(p,on,ms=8000)=>p.waitForFunction(on=>!!document.querySelector('#msgs .bub.typing')===on,on,{timeout:ms});
const openDM=async(X,o)=>{await X.p.click('.tabs [data-go=chats]');await X.p.waitForSelector(`[data-chat="${o}"]`,{timeout:10000});await X.p.click(`[data-chat="${o}"]`);await X.p.waitForSelector('#cf input')};
await openDM(A,B.uid);await openDM(B,A.uid);await B.p.waitForTimeout(800);
ok(!(await typVis(B.p)),'no typing bubble before anyone types');
await A.p.type('#cf input','hello th',{delay:60});
await waitTyp(B.p,true);ok(true,'friend sees a typing bubble while you type');
ok((await B.p.getAttribute('#msgs .bub.typing','aria-label'))==='Alice is typing','bubble says “Alice is typing” for screen readers');
ok(!(await typVis(A.p)),'you don’t see your own typing bubble');
console.log('scroll',await B.p.evaluate(()=>[scrollY,innerHeight,document.documentElement.scrollHeight,document.querySelector('#msgs').getBoundingClientRect().height]));await B.p.screenshot({path:SP+'typing.png'});
await A.p.fill('#cf input','');await A.p.dispatchEvent('#cf input','input');
await waitTyp(B.p,false);ok(true,'bubble goes away when you delete what you typed');
await A.p.type('#cf input','hi bob!',{delay:50});await waitTyp(B.p,true);
await A.p.press('#cf input','Enter');
await B.p.waitForFunction(()=>[...document.querySelectorAll('#msgs .bub')].some(b=>b.textContent==='hi bob!'),null,{timeout:10000});
await waitTyp(B.p,false,4000);ok(true,'bubble turns into the real message when you send');
await A.p.type('#cf input','wait',{delay:50});await waitTyp(B.p,true);const t0=Date.now();
await waitTyp(B.p,false,12000);const gap=Date.now()-t0;ok(gap>3000&&gap<11000,'if you stop typing, the bubble disappears on its own after a few seconds ('+gap+' ms)');
await A.p.type('#cf input','!',{delay:50});await waitTyp(B.p,true);
await A.p.click('.chead [data-go=chats]');await waitTyp(B.p,false,5000);ok(true,'leaving the chat clears the bubble');
await A.p.click(`[data-chat="${B.uid}"]`);await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','');
// group chat
await A.p.click('.chead [data-go=chats]');await A.p.click('[data-go=newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Typing crew');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.click('#gf .btn');
await A.p.waitForSelector('#ghead',{timeout:10000});
await B.p.click('.chead [data-go=chats]');await B.p.waitForSelector('[data-group]',{timeout:15000});await B.p.click('[data-group]');await B.p.waitForSelector('#ghead');await B.p.waitForTimeout(800);
await B.p.type('#cf input','on my way',{delay:60});
await waitTyp(A.p,true);ok(true,'group chat shows a typing bubble too');
ok((await A.p.evaluate(()=>{const b=document.querySelector('#msgs .bub.typing');const f=b&&b.previousElementSibling;return f&&f.className.includes('from')?f.textContent:''}))==='Bob','group bubble shows who is typing');
await A.p.waitForTimeout(400);await A.p.screenshot({path:SP+'typing-group.png'});
await B.p.press('#cf input','Enter');await waitTyp(A.p,false,5000);ok(true,'group bubble goes when the message is sent');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
