// Friends page: suggestions + search, not everyone: post, see with ring, auto-advance, seen state, reply, delete, 24h expiry, video story.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5057);
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];global.E2=errs;
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860},permissions:['camera','microphone']});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));
  await p.goto('http://localhost:5057/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}

const U={};for(const [n,e] of [['Alice','a10'],['Bob','b10'],['Carol','c10'],['Dan','d10'],['Frank Ocean','f10'],['Gina','g10'],['Hana','h10']]){console.log('   signup',n);U[n]=await person(n,e+'@example.com')}
const fol=async(who,whom)=>{const p=U[who].p;await p.click('.tabs [data-go=feed]');await p.evaluate(()=>0);await p.click('.tabs [data-go=friends]');await p.fill('#fsearch',whom.split(' ')[0]);await p.waitForSelector(`#fres [data-follow="${U[whom].uid}"]`,{timeout:15000});await p.click(`#fres [data-follow="${U[whom].uid}"]`);await p.waitForTimeout(700)};
await fol('Alice','Bob');await fol('Bob','Carol');await fol('Dan','Alice');
const A=U.Alice.p;await A.reload();await A.waitForSelector('.tabs:not([hidden])',{timeout:20000});await A.click('.tabs [data-go=friends]');await A.waitForSelector('#sugg');await A.waitForTimeout(1500);
const sug=await A.$$eval('#sugg > div:first-child .req .who b',x=>x.map(e=>e.textContent));console.log('   suggestions:',JSON.stringify(sug));
ok(!(await A.textContent('#main')).includes('Everyone on Glimpse'),'no "Everyone on Glimpse" list any more');
ok(sug.includes('Dan')&&(await A.textContent('#sugg')).includes('Follows you'),'suggests Dan because he follows Alice');
ok(sug.includes('Carol')&&(await A.textContent('#sugg')).includes('Friends with Bob'),'suggests Carol because Bob follows her');
ok(sug.length<=3&&!sug.includes('Frank Ocean'),'not everyone is shown (Frank isn’t suggested)');
ok((await A.textContent('#sugg')).includes('You follow (1)'),'shows who you follow');
await A.fill('#fsearch','oce');await A.waitForSelector('#fres .req');ok((await A.textContent('#fres')).includes('Frank Ocean'),'searching part of a name finds Frank');
ok(await A.$eval('#sugg',e=>e.hidden),'suggestions hide while searching');
await A.fill('#fsearch','@gin');await A.waitForSelector('#fres .req');ok((await A.textContent('#fres')).includes('Gina'),'searching by @username works');
await A.fill('#fsearch','zzz');await A.waitForSelector('#fres .empty');ok((await A.textContent('#fres')).includes('No one called'),'no match shows a friendly message with invite tip');
await A.screenshot({path:SP+'fs2.png'});
await A.fill('#fsearch','frank');await A.click(`#fres [data-follow="${U['Frank Ocean'].uid}"]`);await A.waitForTimeout(800);
ok(await A.inputValue('#fsearch')==='frank','search stays after following someone');
await A.click('#fsx');ok(await A.inputValue('#fsearch')===''&&!(await A.$eval('#sugg',e=>e.hidden)),'× clears the search');
ok((await A.textContent('#sugg')).includes('You follow (2)'),'Frank is now in "You follow"');
await A.screenshot({path:SP+'fs1.png'});
console.log('errors:',JSON.stringify(errs));console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e.message.split('\n')[0]);console.log(JSON.stringify(global.E2));process.exit(1)});
