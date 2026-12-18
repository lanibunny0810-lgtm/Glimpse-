// Game Night round 5: colour cards, checkers, race home, word grid, team four in a row, daily rewards, achievements, avatar maker
// (+ My World round 5).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5084);
const go=async(X,t)=>{for(const s of ['#local [data-lback]','[data-pzback]','.chead [data-back]','[data-otnback]','[data-mwback]','[data-stback]'])if(await X.p.$(s)){await X.p.click(s);await X.p.waitForTimeout(150)}await X.p.click(`.tabs [data-tab=${t}]`)};
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const U='http://localhost:5084/games/';
(async()=>{
const b=await chromium.launch();const errs=[];fs.mkdirSync(SP,{recursive:true});
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @ '+String(e.stack||'').split('\n').slice(1,4).join(' < ')));p.on('dialog',d=>{errs.push(name+' dialog: '+d.message());d.dismiss()});
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});
  await p.click('[data-amode=up]');await p.fill('#af [name=name]',name);await p.fill('#af [name=email]',email);await p.fill('#af [name=pw]','sunshine123');await p.click('#af .btn');
  await p.waitForSelector('.tabs',{timeout:20000});
  const uid=await p.evaluate(()=>window.GN.state().uid);return{p,ctx,uid,name}}
const A=await person('Alice','alice38@example.com'),B=await person('Bob','bob38@example.com');
const add=async(X,Y)=>{await go(X,'friends');await X.p.waitForSelector(`[data-add="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-add="${Y.uid}"]`);await X.p.waitForTimeout(400)};
for(const [X,Y] of [[A,B],[B,A]])await add(X,Y);
await A.p.waitForFunction(b=>window.GN.state().friends.includes(b),B.uid,{timeout:15000});
const gnpOf=(X,u)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const d=await db.doc('gnp/'+u).get();return d.exists?d.data():null},u||X.uid);

// ---- new two-player games against the computer, played to the end
const cands=async y=>A.p.evaluate(y=>{const S=window.GN.localState(),d=S.data,R=window.GN.r5;
  if(y==='uc'){const c=[];for(const k of d.h[0])if(R.ucOk(d,k))for(let ch=0;ch<4;ch++)c.push(k*4+ch);return c.concat([-1,-2])}
  if(y==='ck')return R.ckMoves(d,0).map(m=>m[0]*64+m[1]);
  if(y==='ld')return d.roll==null?[{r:1+Math.floor(Math.random()*6)}]:[0,1,2].map(t=>({t}));
  if(y==='tc')return d.on?[0,1,2,3,4,5,6].map(c=>({c})):[];return[]},y);
async function playOut(y){for(let k=0;k<(y==='ld'||y==='ck'?4000:900);k++){const st=await A.p.evaluate(()=>{const S=window.GN.localState();return S?{over:S.over,win:S.win,me:window.GN.lme()}:null});
    if(!st||st.over)return st;if(st.me==='L1'&&y!=='tc'){await A.p.waitForTimeout(40);continue}
    const c=(await cands(y)).sort(()=>Math.random()-.5);let moved=false;for(const v of c){if(await A.p.evaluate(v=>window.GN.ltry(v),v)){moved=true;break}}if(!moved)await A.p.waitForTimeout(60)}
  return null}
for(const y of ['uc','ck','ld']){await A.p.evaluate(y=>window.GN.lcpu(y,2),y);await A.p.waitForSelector('#local .gc');if(y==='ck')await A.p.screenshot({path:SP+'gn38-ck.png'});
  if(y==='uc')await A.p.screenshot({path:SP+'gn38-uc.png'});if(y==='ld')await A.p.screenshot({path:SP+'gn38-ld.png'});
  const st=await playOut(y);ok(st&&st.over,'a whole game of '+y+' against the computer finishes (winner '+(st&&st.win)+')')}
// checkers by tapping: pick a piece, then a square
await A.p.evaluate(()=>window.GN.lcpu('ck',1));await A.p.waitForSelector('#local [data-cks]');await A.p.click('#local [data-cks]');await A.p.waitForSelector('#local .ckb .dest');
await A.p.click('#local .ckb .dest');await A.p.waitForFunction(()=>{const S=window.GN.localState();return S&&S.n>=2},null,{timeout:8000});ok(true,'checkers: tap a piece, tap a square, Robo answers');
// race home: roll button
await A.p.evaluate(()=>window.GN.lcpu('ld',1));await A.p.waitForSelector('#local [data-ldr]');await A.p.click('#local [data-ldr]');
await A.p.waitForFunction(()=>{const S=window.GN.localState();return S&&S.n>=1},null,{timeout:8000});ok(true,'race home: the roll button rolls');
// team four in a row on one phone, 4 players
await A.p.evaluate(()=>window.GN.r5.lstart('tc',['Ann','Ben','Cat','Dan']));await A.p.waitForSelector('#local [data-v*=seat]');await A.p.click('#local [data-v*=seat]');
await A.p.waitForSelector('#local .c4 button.col');ok(/Ann[\s\S]*Cat/.test(await A.p.textContent('#local .tct.t0')),'teams split: Ann & Cat vs Ben & Dan');await A.p.screenshot({path:SP+'gn38-tc.png'});
{const st=await playOut('tc');ok(st&&st.over,'a team game finishes');const d=await A.p.evaluate(()=>window.GN.localState().data);ok(d.wt===-1||d.wl&&d.wl.length>=4,'a team won with 4 in a row (team '+d.wt+')')}

// ---- word grid in a chat
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');await A.p.click('.chead [data-games]');await A.p.click('#sh [data-startin=bg]');
await A.p.waitForSelector('.gc.g-bg [data-bgs]');await A.p.click('.gc.g-bg [data-bgs]');await A.p.waitForSelector('#bgo .bgg button');
const found=await A.p.evaluate(async()=>{const g=[...document.querySelectorAll('#bgo .bgg button')].map(b=>b.textContent.toLowerCase()).join('');const t=await (await fetch('words.txt')).text();
  const ws=t.split('\n').filter(w=>w.length>=3&&w.length<=6);const path=w=>{const go=(i,k,u)=>{if(g[i]!==w[k])return null;if(k===w.length-1)return[i];u.add(i);
    for(let j=0;j<16;j++){if(u.has(j)||Math.abs((i>>2)-(j>>2))>1||Math.abs((i&3)-(j&3))>1)continue;const r=go(j,k+1,u);if(r){u.delete(i);return[i,...r]}}u.delete(i);return null};for(let i=0;i<16;i++){const r=go(i,0,new Set());if(r)return r}return null};
  for(const w of ws){const p=path(w);if(p)return{w,p}}return null});
ok(!!found,'the grid has a real word: '+(found&&found.w));
if(found){for(const i of found.p)await A.p.click(`#bgo [data-bgc="${i}"]`);await A.p.click('#bgo [data-bgadd]');await A.p.waitForFunction(w=>document.querySelector('#bgo .bgfound').textContent.includes(w),found.w);ok(true,'word added')}
await A.p.click('#bgo [data-bgc="0"]');await A.p.click('#bgo [data-bgc="5"]');await A.p.click('#bgo [data-bgc="10"]');await A.p.click('#bgo [data-bgadd]');
await A.p.waitForTimeout(300);await A.p.screenshot({path:SP+'gn38-bg.png'});await A.p.click('#bgo [data-bgdone]');await A.p.waitForFunction(()=>!document.querySelector('#bgo'));
await go(B,'chats');await B.p.click(`[data-open="dm:${A.uid}"]`);await B.p.waitForSelector('.gc.g-bg [data-bgs]',{timeout:15000});await B.p.click('.gc.g-bg [data-bgs]');await B.p.waitForSelector('#bgo');await B.p.click('#bgo [data-bgdone]');
await B.p.waitForFunction(()=>Object.values(window.GN.gameState('dm',window.GN.state().chatId)).some(S=>S.y==='bg'&&S.over),null,{timeout:15000});
{const S=await B.p.evaluate(()=>Object.values(window.GN.gameState('dm',window.GN.state().chatId)).find(S=>S.y==='bg'));{const mine=S.data.cur[S.pl.indexOf(A.uid)];ok(S.pl[S.win]===A.uid&&(!found||mine.includes(found.w))&&mine.length<=2,'Alice wins the word grid with her real words: '+mine)}}
await B.p.screenshot({path:SP+'gn38-bgres.png'});

// ---- daily rewards
await go(A,'play');await A.p.waitForSelector('[data-lgclaim]');const c0=await A.p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('gn-world')).coins}catch(e){return 15}});
await A.p.click('[data-lgclaim]');await A.p.waitForTimeout(800);{const g=await gnpOf(A);ok(g.lg&&g.lg.n===1&&g.lg.c===0,'reward claimed: '+JSON.stringify(g.lg))}
{const c1=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')).coins);ok(c1===c0+5,'5 coins went to My World ('+c0+' → '+c1+')')}
ok(!(await A.p.$('[data-lgclaim]')),'only once a day');await A.p.screenshot({path:SP+'gn38-lg.png'});

// ---- achievements + avatar
await go(A,'me');await A.p.waitForSelector('[data-achv]');await A.p.click('[data-achv]');await A.p.waitForSelector('#sh .ach');
{const n=await A.p.$$eval('#sh .ach',l=>l.length),bars=await A.p.$$eval('#sh .achb i',l=>l.map(i=>i.style.width));ok(n>=30&&bars.length===n,'achievements page lists '+n+' badges with progress bars');ok(bars.some(w=>w!=='0%'&&w!=='100%'),'some show partial progress')}
await A.p.screenshot({path:SP+'gn38-achv.png'});await A.p.click('#sh [data-close]');
await A.p.click('[data-ava="hs|3"]');await A.p.click('[data-ava="hc|4"]');await A.p.click('[data-ava="ac|5"]');await A.p.click('[data-avasave]');await A.p.waitForTimeout(800);
{const g=await gnpOf(A);ok(g.ava&&g.ava.hs===3&&g.ava.hc===4&&g.ava.ac===5,'avatar saved')}
await A.p.screenshot({path:SP+'gn38-ava.png'});
await go(B,'friends');await B.p.waitForFunction(()=>!!document.querySelector('.av.ava svg'),null,{timeout:15000});ok(true,'Bob sees Alice’s drawn avatar');

// ---- My World round 5
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');await A.p.click('[data-mwnew]');await A.p.fill('#mwf [name=n]','Pip');await A.p.click('#mwf > button.btn');await A.p.waitForSelector('#world [data-mwp]');
await A.p.evaluate(()=>{const W=window.GN.mw();W.coins=600;W.people[0].xp=300;W.people[0].u=20;W.people[0].pet={k:'cat',n:'Mittens',c:0,px:0};window.GN.redraw()});
// vehicles
await A.p.click('#world .list [data-mwp]');await A.p.waitForSelector('#sh [data-mwvh=car]');await A.p.click('#sh [data-mwvh=car]');ok(await A.p.evaluate(()=>window.GN.mw().people[0].vh==='car'),'bought Pip a little car');
await A.p.waitForSelector('#sh [data-mwride]');await A.p.click('#sh [data-mwride]');await A.p.waitForSelector('#world .mwp.riding .mwvh svg');ok(await A.p.evaluate(()=>window.GN.mw().people[0].u>=60),'riding is fun (+40)');
await A.p.screenshot({path:SP+'gn38-ride.png'});
// town shops
await A.p.click('[data-mwshop]');await A.p.click('#sh [data-mwcat=town]');await A.p.click('#sh [data-mwbuy=bakery]');await A.p.click('#sh [data-close]');
ok(await A.p.evaluate(()=>window.GN.mw().items.some(x=>x.k==='bakery')),'bought a bakery');await A.p.waitForSelector('[data-mwshopc]');
await A.p.evaluate(()=>{window.GN.mw().shc-=3*36e5;window.GN.redraw()});await A.p.waitForFunction(()=>/🪙9 /.test(document.querySelector('[data-mwshopc]').textContent));
{const c0=await A.p.evaluate(()=>window.GN.mw().coins);await A.p.click('[data-mwshopc]');ok(await A.p.evaluate(c=>window.GN.mw().coins===c+9,c0),'3 hours of bakery = 9 coins collected')}
await A.p.evaluate(()=>{window.GN.mw().shc-=40*36e5;window.GN.redraw()});ok(/🪙72 /.test(await A.p.textContent('[data-mwshopc]')),'shops save up at most a day (72 coins)');
// night sky
await A.p.evaluate(()=>{window.__gh=Date.prototype.getHours;Date.prototype.getHours=function(){return 22};window.GN.redraw()});await A.p.waitForSelector('#mwscene.night');
ok(/🌙 (New|Waxing|First|Full|Waning|Last)/.test(await A.p.textContent('#world .sub')),'night shows the moon phase: '+(await A.p.textContent('#world .sub')).split('🌙')[1]);
await A.p.screenshot({path:SP+'gn38-night.png'});await A.p.evaluate(()=>{Date.prototype.getHours=window.__gh;window.GN.redraw()});
// photo album
await A.p.click('[data-mwsnap]');await A.p.waitForSelector('#sh [data-mwalbadd]',{timeout:10000});await A.p.click('#sh [data-mwalbadd]');
await A.p.waitForFunction(()=>(window.GN.mw().al||[]).length===1,null,{timeout:15000});ok(true,'world photo added to the album');
await A.p.click('[data-mwalbum]');await A.p.waitForSelector('#sh .mwalb img');ok(true,'album opens');await A.p.click('#sh [data-close]');
// bakery rush
await A.p.click('[data-mwbake]');
for(let r=0;r<3;r++){await A.p.waitForFunction(n=>document.querySelectorAll('#sh .mwcake .tops i').length===n&&!document.querySelector('#sh .mwbk'),3+r,{timeout:8000});
  const ord=await A.p.$$eval('#sh .mwcake .tops i',l=>l.map(i=>i.textContent));await A.p.waitForSelector('#sh .mwbk',{timeout:8000});
  for(const x of ord)await A.p.click(`#sh [data-mwbk="${x}"]`);await A.p.waitForTimeout(100)}
await A.p.waitForSelector('#sh [data-mwbake]',{timeout:8000});ok(/3 of 3/.test(await A.p.textContent('#sh')),'baked 3 perfect cakes');await A.p.screenshot({path:SP+'gn38-bake.png'});await A.p.click('#sh [data-close]');
// hide and seek
await A.p.click('[data-mwseek]');for(let k=0;k<40;k++){if(await A.p.$('#sh [data-mwseek]'))break;await A.p.waitForTimeout(250);const sp=await A.p.$$('#sh [data-mwhide]:not(.no)');if(sp.length)await sp[Math.floor(Math.random()*sp.length)].click().catch(()=>{})}
ok(/You found Mittens/.test(await A.p.textContent('#sh')),'hide and seek finishes: '+(await A.p.textContent('#sh h2+p')||'').slice(0,40));await A.p.click('#sh [data-close]');
// fishing tournament
await A.p.click('[data-mwfish]');for(let k=0;k<5;k++){await A.p.waitForSelector('#sh [data-mwreel]');await A.p.click('#sh [data-mwreel]');await A.p.waitForTimeout(120)}
await A.p.waitForSelector('#sh .mwft');await A.p.waitForTimeout(800);{const g=await gnpOf(A);ok(g.ft&&g.ft.w>0&&g.ft.n>=0,'fishing trip counted for the weekly tournament: '+JSON.stringify(g.ft))}
await A.p.click('#sh [data-close]');await A.p.waitForTimeout(3000);
// Bob visits: album and tournament
await A.p.evaluate(()=>window.GN.mw().al);await B.p.evaluate(async()=>{});
await go(B,'play');await B.p.click('[data-mwworld=""]');await B.p.waitForSelector('#world');await B.p.click('[data-mwstreet]');await B.p.waitForSelector(`[data-mwvisit="${A.uid}"]`,{timeout:15000});await B.p.click(`[data-mwvisit="${A.uid}"]`);
await B.p.waitForSelector('[data-mwalbum]',{timeout:15000});await B.p.click('[data-mwalbum]');await B.p.waitForSelector('#sh .mwalb img');ok(!(await B.p.$('#sh [data-mwaldel]')),'Bob can flip through Alice’s album (but not delete)');
await B.p.screenshot({path:SP+'gn38-album.png'});

console.log('errors:',errs.length?errs:'none');ok(!errs.length,'no page errors');console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
