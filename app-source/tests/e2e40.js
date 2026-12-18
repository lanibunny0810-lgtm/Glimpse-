// Round 6 part 2: forward messages, nicknames, status, take a break, download my data.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5090);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5090/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}
const A=await person('Alice','alice40@example.com'),B=await person('Bob','bob40@example.com');
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${B.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${B.uid}"]`);
await B.p.click('.tabs [data-go=friends]');await B.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-follow="${A.uid}"]`);await B.p.waitForTimeout(800);
globalThis.PG=[A.p,B.p];
const toastHas=(X,re,ms=20000)=>X.p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#toast').textContent),re,{timeout:ms});
const C=await person('Cara','cara40@example.com');
await C.p.click('.tabs [data-go=friends]');await C.p.waitForSelector(`[data-follow="${A.uid}"]`,{timeout:15000});await C.p.click(`[data-follow="${A.uid}"]`);
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector(`[data-follow="${C.uid}"]`,{timeout:15000});await A.p.click(`[data-follow="${C.uid}"]`);await A.p.waitForTimeout(800);
// ---- forward: Bob sends Alice a message, Alice forwards it to Cara
await B.p.click('.tabs [data-go=friends]');await B.p.click(`.who[data-user="${A.uid}"]`);await B.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-chat="${A.uid}"]`);
await B.p.waitForSelector('#cf input');await B.p.fill('#cf input','party at 6!');await B.p.press('#cf input','Enter');
await A.p.click('.tabs [data-go=chats]');await A.p.waitForSelector(`[data-chat="${B.uid}"]`,{timeout:20000});await A.p.click(`[data-chat="${B.uid}"]`);
await A.p.waitForSelector('#msgs .bub:not(.me)',{timeout:20000});await A.p.click('#msgs .bub:not(.me)');await A.p.click('[data-fwd]');await A.p.waitForSelector('.fwdm');
ok(await A.p.$(`.fwdm [data-fwdto="dm:${C.uid}"]`)!==null,'forward list includes other friends');await A.p.screenshot({path:SP+'forward.png'});
await A.p.click(`.fwdm [data-fwdto="dm:${C.uid}"]`);await A.p.waitForSelector('.fwdm .fwrow.done');ok(true,'forwarded');await A.p.click('[data-fwdx]');
await C.p.click('.tabs [data-go=chats]');await C.p.waitForSelector(`[data-chat="${A.uid}"]`,{timeout:20000});await C.p.click(`[data-chat="${A.uid}"]`);
await C.p.waitForSelector('#msgs .bub .fwl',{timeout:20000});ok((await C.p.textContent('#msgs .bub:not(.me)')).includes('party at 6!'),'friend gets the forwarded message, marked ↪ Forwarded');
// ---- nickname (Alice calls Bob "Bobby B")
await A.p.click('[data-cmore]');await A.p.click('[data-nick]');await A.p.fill('#nickf input','Bobby B');await A.p.press('#nickf input','Enter');await toastHas(A,'Nickname saved');
await A.p.waitForFunction(()=>document.querySelector('.chead .who b').textContent==='Bobby B');ok(true,'nickname shows in the chat header');
const nn=await A.p.evaluate(async me=>(await (await window.claude.use('db')).doc('rposts/'+me+'/to/'+me).get()).data().nn,A.uid);ok(nn&&nn[B.uid]==='Bobby B','nickname saved privately');
const bp=await A.p.evaluate(async id=>JSON.stringify((await (await window.claude.use('db')).doc('people/'+id).get()).data()),A.uid);ok(!bp.includes('Bobby B'),'nickname isn’t in the public profile');
await A.p.click('.chead .back');await A.p.waitForSelector(`[data-chat="${B.uid}"]`);ok((await A.p.textContent(`[data-chat="${B.uid}"]`)).includes('Bobby B'),'nickname shows in the chat list');
// ---- status
await B.p.click('.chead .back');await B.p.click('.tabs [data-go=me]');await B.p.click('#ststog');await B.p.click('[data-stsi="gaming 🎮"]');await B.p.click('#stsf .btn:not(.alt)');await toastHas(B,'Status shared');
ok((await B.p.textContent('.stsl')).includes('gaming'),'status shows on your profile');
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.people .stsb',{timeout:20000});ok((await A.p.textContent('.people .stsb')).includes('gaming'),'friends see the status bubble');
await A.p.screenshot({path:SP+'status.png'});
await A.p.click(`.people [data-user="${B.uid}"], .people [data-story="${B.uid}"]`);await A.p.waitForSelector('.nickt');ok((await A.p.textContent('.nickt')).includes('Bobby B'),'profile shows your nickname for them');
// ---- take a break (0.1 minutes for the test)
await A.p.evaluate(()=>{localStorage.setItem('glimpse-brk','0.1');localStorage.removeItem('glimpse-use')});await A.p.waitForSelector('.brkm',{timeout:30000});ok(true,'break reminder pops up');
await A.p.screenshot({path:SP+'break.png'});await A.p.click('[data-brkok]');ok(!(await A.p.$('.brkm')),'can close it');
await A.p.evaluate(()=>localStorage.setItem('glimpse-brk','0'));await A.p.click('.tabs [data-go=me]');await A.p.waitForSelector('#brksel');await A.p.selectOption('#brksel','30');await toastHas(A,'30 minutes');
ok(await A.p.evaluate(()=>localStorage.getItem('glimpse-brk'))==='30','setting is saved');
// ---- download my data
await A.p.click('.tabs [data-go=create]');await A.p.click('[data-scene=sunset]');await A.p.waitForSelector('#big');await A.p.fill('#cap','export me');await A.p.click('#share');
await A.p.waitForFunction(()=>[...document.querySelectorAll('.post .cap')].some(x=>x.textContent.includes('export me')),null,{timeout:20000});
await A.p.click('.tabs [data-go=me]');const [dl]=await Promise.all([A.p.waitForEvent('download',{timeout:60000}),A.p.click('#dlgo')]);
const fp=await dl.path(),html=fs.readFileSync(fp,'utf8');ok(/glimpse-my-data-\d{4}-\d\d-\d\d\.html/.test(dl.suggestedFilename()),'file name '+dl.suggestedFilename());
ok(html.includes('export me')&&html.includes('data:image/'),'download has your posts with the photos inside');ok(html.includes('party at 6!'),'download has your chats');
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{if(globalThis.PG){await PG[0].screenshot({path:SP+'crashA.png'}).catch(()=>{});await PG[1].screenshot({path:SP+'crashB.png'}).catch(()=>{})}console.log('CRASH',e.message.split('\n').slice(0,6).join(' / '));process.exit(1)});
