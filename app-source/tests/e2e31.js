// Batch C: daily photo prompt, on this day, birthdays.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5080);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5080/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice31@example.com'),B=await person('Bob','bob31@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);

globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const feedOf=async X=>{await X.p.click('.tabs [data-go=me]');await X.p.click('.tabs [data-go=feed]');await X.p.waitForSelector('.dprompt,.post,.empty',{timeout:15000})};
// ---- daily prompt
await feedOf(A);await A.p.waitForSelector('.dprompt');const prompt=await A.p.textContent('.dprompt .dpt b');ok(prompt.length>3,'feed shows today’s photo prompt: '+prompt);
await feedOf(B);await B.p.click('#dpgo');await B.p.waitForSelector('.dpchip');
await B.p.click('[data-scene=meadow]');await B.p.waitForSelector('#big');await B.p.waitForSelector('.dpchip');ok((await B.p.inputValue('#cap')).includes(prompt),'Answer it opens Create with the prompt as the caption');await B.p.click('#share');
await B.p.waitForFunction(()=>document.querySelector('.dprompt .dpdone'),null,{timeout:20000});ok(true,'your card says Posted after answering');
await feedOf(A);await A.p.waitForSelector('.post.dplk .dplov',{timeout:20000});ok(true,'friend’s answer is blurred until you answer');
ok(!!(await A.p.$('.dprompt .dpl')),'prompt card shows blurred answers');ok(/1 friend has answered/.test(await A.p.textContent('.dprompt')),'says how many friends answered');
await A.p.screenshot({path:SP+'prompt-locked.png'});
await A.p.click('#dpgo');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');await A.p.click('#share');
await A.p.waitForFunction(()=>document.querySelector('.dprompt .dpdone')&&!document.querySelector('.post.dplk'),null,{timeout:20000});ok(true,'after answering, friends’ answers unlock');
ok(!!(await A.p.$('.dprompt .dpans [data-open]')),'answers row opens posts');
const dp=await A.p.evaluate(async i=>(await (await window.claude.use('db')).doc('people/'+i).get()).data().posts[0].dp,A.uid);ok(/^\d{4}-\d{2}-\d{2}$/.test(dp),'answer is marked with the day '+dp);
await A.p.screenshot({path:SP+'prompt-open.png'});
// ---- on this day
await A.p.evaluate(async i=>{const db=await window.claude.use('db'),ref=db.doc('people/'+i),d=(await ref.get()).data();const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle='#e48';x.fillRect(0,0,40,40);
  const t=new Date();t.setFullYear(t.getFullYear()-1);d.posts.push({id:'old1',img:c.toDataURL('image/jpeg',.8),filter:'Original',cap:'a year ago!',t:t.getTime()});await ref.set(d)},A.uid);
await A.p.reload();await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.p.waitForSelector('.mem',{timeout:20000});
ok((await A.p.textContent('.mem')).includes('1 year ago'),'On this day shows last year’s post');
await A.p.click('.mem [data-open]');await A.p.waitForSelector('.modal .post');ok((await A.p.textContent('.modal .post .cap')).includes('a year ago'),'tapping the memory opens it');await A.p.keyboard.press('Escape');
await A.p.click('#memx');await A.p.waitForFunction(()=>!document.querySelector('.mem'));ok(true,'memory card can be hidden for today');
// ---- birthdays
const md=await B.p.evaluate(()=>{const d=new Date();return[String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')]});
await B.p.click('.tabs [data-go=me]');await B.p.click('#edit');await B.p.waitForSelector('#ef');await B.p.selectOption('#ef [name=bm]',md[0]);await B.p.selectOption('#ef [name=bd]',md[1]);await B.p.click('#ef button.btn:not([type=button])');
await toastHas(B,'Profile saved');await B.p.waitForSelector('.phead .since',{timeout:10000});ok((await B.p.textContent('.phead')).includes('Birthday'),'birthday shows on your profile');
const bd=await B.p.evaluate(async i=>(await (await window.claude.use('db')).doc('people/'+i).get()).data().bday,B.uid);ok(bd===md.join('-'),'only month and day are saved: '+bd);
await feedOf(B);await B.p.waitForSelector('.anniv.bday',{timeout:10000});ok(/Happy birthday/.test(await B.p.textContent('.anniv.bday')),'you get a happy birthday card');
await feedOf(A);await A.p.waitForSelector('[data-hbd]',{timeout:20000});ok(/birthday today/.test(await A.p.textContent('.anniv.bday')),'friends see a birthday card');
await A.p.screenshot({path:SP+'bday.png'});
await A.p.click('[data-hbd]');await toastHas(A,'Sent');await A.p.waitForFunction(()=>!document.querySelector('[data-hbd]'),null,{timeout:8000});
const m=await A.p.evaluate(async([a,b])=>(await (await window.claude.use('db')).doc(`dms/${a}/to/${b}`).get()).data().m.map(x=>x.text),[A.uid,B.uid]);ok(m.some(t=>t.includes('Happy birthday')),'Say happy birthday sends a message');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
