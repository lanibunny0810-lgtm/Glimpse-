// About Me boards: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5069);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5069/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice20@example.com'),B=await person('Bob','bob20@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);


const me=async X=>{await X.p.click('.tabs [data-go=me]');await X.p.waitForSelector('.phead')};
await me(A);ok(!!(await A.p.$('.bnudge #bedit')),'profile invites you to make an About Me board');
await A.p.click('#bedit');await A.p.waitForSelector('#bf');
for(const k of ['art','dogs','gaming','music'])await A.p.click(`#bf [data-int=${k}]`);
await A.p.fill('#bf [name=f_song]','Espresso');await A.p.fill('#bf [name=f_food]','<img src=x onerror=alert(1)>');await A.p.click('#bf [data-bbg=mint]');
await A.p.click('#bf button.btn:not(.alt)');await A.p.waitForSelector('.board');
ok((await A.p.$$('.board .btile')).length===4,'board shows the 4 picked interests');
ok(!(await A.p.$('.board .bfav img'))&&(await A.p.textContent('.board')).includes('<img src=x'),'favourites are shown as plain text (no tricks)');
await A.p.waitForTimeout(600);await A.p.$eval('.board',e=>e.scrollIntoView());await A.p.screenshot({path:SP+'board-mine.png'});
// limit of 12
await A.p.click('#bedit');await A.p.waitForSelector('#bf');const ks=await A.p.$$eval('#bf [data-int][aria-pressed=false]',b=>b.map(x=>x.dataset.int));
for(const k of ks.slice(0,10))await A.p.click(`#bf [data-int=${k}]`);ok((await A.p.$$('#bf [data-int][aria-pressed=true]')).length===12,'you can’t pick more than 12 interests');
await A.p.click('#bcancel');ok((await A.p.$$('.board .btile')).length===4,'Cancel keeps the board as it was');
// Bob makes his from the Friends tab
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector('#bmake');ok(true,'Friends tab invites you to make a board to see matches');
await B.p.click('#bmake');await B.p.waitForSelector('#bf');
for(const k of ['art','dogs','soccer'])await B.p.click(`#bf [data-int=${k}]`);await B.p.fill('#bf [name=f_song]','espresso ');
await B.p.click('#bf button.btn:not(.alt)');await B.p.waitForSelector('.board');await B.p.waitForTimeout(1500);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForTimeout(500);
const row=await B.p.evaluate(a=>{const w=[...document.querySelectorAll('.req')].find(r=>r.querySelector(`[data-user="${a}"]`)&&/match/.test(r.textContent));return w?w.querySelector('.why').textContent:''},A.uid);
ok(row.startsWith('67% match'),'Friends tab lists Alice under people who like what you like: '+row);
await B.p.screenshot({path:SP+'board-matches.png',fullPage:true});
await B.p.click(`[data-user="${A.uid}"]`);await B.p.waitForSelector('.board');
ok((await B.p.textContent('.board .mpc'))==='67% match','Alice’s board shows a 67% match for Bob');
ok((await B.p.$$('.board .btile.both')).length===2&&(await B.p.$$('.board .bfav.both')).length===1,'shared interests and the same favourite song are highlighted');
ok((await B.p.textContent('.bboth')).includes('Art')&&(await B.p.textContent('.bboth')).includes('Dogs'),'“You both like” lists Art and Dogs');
ok(!(await B.p.$('.board #bedit')),'you can’t edit someone else’s board');
await B.p.$eval('.board',e=>e.scrollIntoView());await B.p.screenshot({path:SP+'board-theirs.png'});
// Alice hides herself from matches
await A.p.click('#bedit');await A.p.waitForSelector('#bf');await A.p.click('#bshow');await A.p.click('#bf button.btn:not(.alt)');await A.p.waitForSelector('.board .bnote');ok(true,'hiding from matches shows a note on your board');
await B.p.waitForFunction(()=>!document.querySelector('.board .mpc'),null,{timeout:10000});ok((await B.p.$$('.board .btile')).length===4,'hidden person: board still shows on profile, without a match %');
await B.p.click('.tabs [data-go=friends]');await B.p.waitForTimeout(400);
ok(!(await B.p.evaluate(()=>[...document.querySelectorAll('.why')].some(w=>/match/.test(w.textContent)))),'hidden person is gone from matches');
// translated
await B.p.evaluate(()=>localStorage.setItem('glimpse-lang','es'));await B.p.reload();await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('.board');await B.p.waitForTimeout(400);
ok((await B.p.textContent('.board')).includes('Arte')&&(await B.p.textContent('.board')).includes('Sobre mí'),'board is translated (Spanish)');
await B.p.evaluate(()=>localStorage.setItem('glimpse-lang','en'));
// delete
await A.p.click('#bedit');await A.p.waitForSelector('#bdel');await A.p.click('#bdel');ok((await A.p.textContent('#bdel'))==='Tap again to delete','delete asks to tap again');
await A.p.click('#bdel');await A.p.waitForSelector('.bnudge');ok(true,'board deleted');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
