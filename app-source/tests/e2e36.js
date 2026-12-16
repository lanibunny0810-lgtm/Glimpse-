// Game Night round 4: quick games, word search + mini crossword, online tournaments, watching a friend, seasonal events
// (+ My World quests, farm animals, trading, street garden, music button).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5082);
const go=async(X,t)=>{for(const s of ['#local [data-lback]','[data-pzback]','.chead [data-back]','[data-otnback]','[data-mwback]','[data-stback]'])if(await X.p.$(s)){await X.p.click(s);await X.p.waitForTimeout(150)}await X.p.click(`.tabs [data-tab=${t}]`)};
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const U='http://localhost:5082/games/';
(async()=>{
const b=await chromium.launch();const errs=[];fs.mkdirSync(SP,{recursive:true});
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @ '+String(e.stack||'').split('\n').slice(1,4).join(' < ')));p.on('dialog',d=>{errs.push(name+' dialog: '+d.message());d.dismiss()});
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});
  await p.click('[data-amode=up]');await p.fill('#af [name=name]',name);await p.fill('#af [name=email]',email);await p.fill('#af [name=pw]','sunshine123');await p.click('#af .btn');
  await p.waitForSelector('.tabs',{timeout:20000});
  const uid=await p.evaluate(()=>window.GN.state().uid);return{p,ctx,uid,name}}
const A=await person('Alice','alice36@example.com'),B=await person('Bob','bob36@example.com'),C=await person('Cara','cara36@example.com');
const add=async(X,Y)=>{await go(X,'friends');await X.p.waitForSelector(`[data-add="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-add="${Y.uid}"]`);await X.p.waitForTimeout(400)};
for(const [X,Y] of [[A,B],[B,A],[A,C],[C,A],[B,C],[C,B]])await add(X,Y);
for(const [X,Y] of [[A,B],[A,C],[B,C],[C,A]])await X.p.waitForFunction(b=>window.GN.state().friends.includes(b),Y.uid,{timeout:15000});
const gnpOf=(X,u)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const d=await db.doc('gnp/'+u).get();return d.exists?d.data():null},u||X.uid);
const P={[A.uid]:A,[B.uid]:B,[C.uid]:C};

// ---- reaction test against the computer
await A.p.evaluate(()=>window.GN.lcpu('qr',2));await A.p.waitForSelector('#local [data-qk]');await A.p.click('#local [data-qk]');await A.p.waitForSelector('#qko.red');
await A.p.click('#qko .qkb');await A.p.waitForSelector('#qko.amber');ok(true,'tapping before green says too soon');
for(let i=0;i<3;i++){await A.p.waitForSelector('#qko.green',{timeout:8000});await A.p.waitForTimeout(150);await A.p.click('#qko .qkb');await A.p.waitForTimeout(50)}
await A.p.waitForFunction(()=>{const S=window.GN.localState();return S&&S.over},null,{timeout:10000});
const qr=await A.p.evaluate(()=>window.GN.localState().data.cur);ok(qr[0]>=150&&qr[0]<1500&&qr[1]>=215&&qr[1]<=285,'reaction times saved for both players: '+qr);
ok(!!(await A.p.$('#local .qkres')),'results card shows both times');await A.p.screenshot({path:SP+'gn36-reaction.png'});

// ---- tap race in a chat
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');
await A.p.click('.chead [data-games]');await A.p.click('#sh [data-startin=tp]');await A.p.waitForSelector('.gc.g-tp [data-qk]');
await go(B,'chats');await B.p.click(`[data-open="dm:${A.uid}"]`);await B.p.waitForSelector('.gc.g-tp [data-qk]',{timeout:15000});
const taps=async(X,n)=>{await X.p.click('.gc.g-tp [data-qk]');await X.p.waitForSelector('#qko.green',{timeout:8000});for(let i=0;i<n;i++)await X.p.click('#qko .qkb',{delay:5});
  await X.p.waitForSelector('#qko[hidden]',{state:'attached',timeout:15000})};
await Promise.all([taps(A,30),taps(B,12)]);
await A.p.waitForFunction(()=>{const c=document.querySelector('.gc.g-tp');return c&&c.querySelector('.qkres .win')&&/Alice|You/.test(c.querySelector('.qkres .win').textContent)},null,{timeout:15000});ok(true,'more taps wins the tap race');
const tp=await A.p.evaluate(b=>Object.values(window.GN.gameState('dm',b)).find(S=>S.y==='tp').data.cur,B.uid);ok(tp[0]===30&&tp[1]===12,'tap counts '+tp);
await A.p.screenshot({path:SP+'gn36-taprace.png'});

// ---- word search and mini crossword
await go(A,'play');await A.p.click('[data-puz]');await A.p.click('[data-pzk=ws]');await A.p.waitForSelector('.wsg');
const Z=await A.p.evaluate(()=>window.GN.pz4());ok(Z.ws.words.length===6&&Z.ws.g.length===64,'word search: 6 words in an 8×8 grid ('+Z.ws.words.join(',')+')');
const find=(W,w)=>{const N=W.N;for(let i=0;i<N*N;i++)for(const [dr,dc] of [[0,1],[1,0],[1,1],[-1,1]]){const r=i/N|0,c=i%N;let s='';for(let k=0;k<w.length;k++){const rr=r+dr*k,cc=c+dc*k;if(rr<0||rr>=N||cc<0||cc>=N)break;s+=W.g[rr*N+cc]}
  if(s===w)return[i,(r+dr*(w.length-1))*N+c+dc*(w.length-1)]}return null};
await A.p.screenshot({path:SP+'gn36-wordsearch.png'});
let first=true;for(const w of Z.ws.words){const [a,z]=find(Z.ws,w);if(first){await A.p.click(`[data-wsc="${z}"]`);await A.p.click(`[data-wsc="${a}"]`);first=false}else{await A.p.click(`[data-wsc="${a}"]`);await A.p.click(`[data-wsc="${z}"]`)}}
await A.p.waitForFunction(()=>/All found in/.test(document.querySelector('#puz').textContent),null,{timeout:8000});ok(true,'word search solved (backwards too)');
await A.p.click('[data-pzk=cw]');await A.p.waitForSelector('.cwg');ok(Z.cws.every((w,i)=>[...w].every((ch,j)=>Z.cws[j][i]===ch)),'crossword reads the same across and down: '+Z.cws.join('/'));
await A.p.click('[data-cwk="Q"]');await A.p.click('[data-cwk=""]');
await A.p.click('[data-cwc="0"]');for(const ch of Z.cws.join(''))await A.p.keyboard.press(ch.toLowerCase());
await A.p.waitForFunction(()=>/Solved in/.test(document.querySelector('#puz').textContent),null,{timeout:8000});ok(true,'mini crossword solved by typing');
await A.p.screenshot({path:SP+'gn36-crossword.png'});
await A.p.waitForTimeout(1200);const dp=(await gnpOf(A)).dp;ok(dp&&dp.ws>0&&dp.cw>0,'word search and crossword times saved '+JSON.stringify(dp));
await go(A,'play');ok(/2 of 4 done/.test(await A.p.textContent('[data-puz]')),'Home card counts 4 puzzles');

// ---- seasonal events
await A.p.evaluate(()=>window.GN.ev('val'));await A.p.waitForSelector('.evb.ev-val');ok(await A.p.evaluate(()=>document.documentElement.dataset.ev==='val'),'Valentine’s banner and theme');
await A.p.screenshot({path:SP+'gn36-valentine.png'});
await A.p.evaluate(()=>window.GN.lcpu('vq',0));if(await A.p.$('[data-uncover]'))await A.p.click('[data-uncover]');await A.p.waitForSelector('#local .tvo button');ok(true,'love trivia plays');
await A.p.evaluate(()=>window.GN.lcpu('ow',0));await A.p.waitForSelector('#local .kb');ok(true,'creepy words plays');
await A.p.evaluate(()=>window.GN.lcpu('uq',0));if(await A.p.$('[data-uncover]'))await A.p.click('[data-uncover]');await A.p.waitForSelector('#local .tvo button');ok(true,'summer trivia plays');
await go(A,'play');await A.p.evaluate(()=>window.GN.ev('hal'));await A.p.waitForSelector('.evb.ev-hal');await A.p.evaluate(()=>window.GN.ev(''));await A.p.waitForFunction(()=>!document.querySelector('.evb'));ok(true,'events come and go with the date');

// ---- watch a friend's game (Bob lets friends watch; Cara watches Alice vs Bob)
await go(B,'me');await B.p.click('[data-lv=on]');await B.p.waitForTimeout(600);
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');await A.p.click('.chead [data-games]');await A.p.click('#sh [data-startin=xo]');await A.p.waitForSelector('.gc.g-xo [data-v="4"]');
await A.p.click('.gc.g-xo [data-gm][data-v="4"]');
await go(B,'chats');await B.p.click(`[data-open="dm:${A.uid}"]`);await B.p.waitForSelector('.gc.g-xo');await B.p.waitForTimeout(1500);
await go(C,'play');await C.p.waitForSelector('[data-watch]',{timeout:15000});ok(/Live now/.test(await C.p.textContent('#app')),'Cara sees Live now on Home');
await C.p.click('[data-watch]');await C.p.waitForSelector('#watch .gc.g-xo');ok(/Bob’s turn|Bob's turn/.test(await C.p.textContent('#watch .gs')),'watching shows whose turn it is');
const marks=()=>C.p.evaluate(()=>document.querySelector('#watch .gc').textContent.replace(/\s/g,'').length);const m0=await marks();
await B.p.click('.gc.g-xo [data-gm][data-v="0"]');await C.p.waitForFunction(()=>/Alice’s turn|Alice's turn/.test(document.querySelector('#watch .gs').textContent),null,{timeout:15000});ok(true,'the watcher sees Bob’s move live');
ok(!(await C.p.$('#watch [data-gm]:not([disabled])'))||await C.p.evaluate(()=>!!document.querySelector('#watch [inert]')),'watchers can’t play');
await C.p.screenshot({path:SP+'gn36-watch.png'});
await go(A,'play');ok(!(await A.p.$('[data-watch]')),'Alice doesn’t see her own game (she has no friends watching on)');

// ---- online tournament: Alice, Bob and Cara play cookie jar
await go(A,'two');await A.p.click('[data-otnnew]');await A.p.click('#sh [data-otng=nm]');for(const u of [B.uid,C.uid])await A.p.check(`#otnf [value="${u}"]`);await A.p.click('#otnf .btn');
await A.p.waitForSelector('#otn .bracket');const T=await A.p.evaluate(u=>window.GN.otn(u),A.uid);ok(T&&T.T.pl.length===4&&T.T.pl.filter(Boolean).length===3&&T.T.y==='nm','tournament with 3 players and a bye');
await A.p.screenshot({path:SP+'gn36-tournament.png'});
async function playMatch(r){const t=await A.p.evaluate(u=>window.GN.otn(u),A.uid);const m=t.B.rounds[r].find(x=>x.a&&x.b&&!x.w);const X=P[m.a],Y=P[m.b];
  await go(X,'play');await X.p.waitForSelector('[data-otn]',{timeout:15000});await X.p.click('[data-otn]');await X.p.waitForSelector('[data-otnplay]',{timeout:15000});await X.p.click('[data-otnplay]');
  await X.p.waitForSelector('.gc.g-nm');const gid=await X.p.evaluate(()=>document.querySelector('.gc.g-nm').dataset.card);ok(gid===m.gid,'match game has the bracket id '+gid);
  await go(Y,'chats');await Y.p.click(`[data-open="dm:${X.uid}"]`);await Y.p.waitForSelector('.gc.g-nm [data-quit]',{timeout:15000});await Y.p.click('.gc.g-nm [data-quit]');await Y.p.click('.gc.g-nm [data-quit]');
  await X.p.waitForFunction(()=>document.querySelector('.gc.g-nm .go[data-start]'),null,{timeout:15000});await X.p.waitForTimeout(2500);return X}
const W1=await playMatch(0);
await A.p.waitForFunction((u,w)=>{const t=window.GN.otn(u);return t&&t.B.rounds[0].some(x=>x.a&&x.b&&x.w===w)},[A.uid,W1.uid],{timeout:15000}).catch(()=>{});
const t1=await A.p.evaluate(u=>window.GN.otn(u),A.uid);ok(t1.B.rounds[0].some(x=>x.a&&x.b&&x.w===W1.uid)&&t1.B.rounds.length===2,'round 1 winner goes through to the final: '+W1.name);
const W2=await playMatch(1);
await W2.p.waitForTimeout(1500);await go(W2,'play');await W2.p.waitForFunction(()=>/Champion/.test(document.querySelector('[data-otn]').textContent),null,{timeout:15000});ok(true,W2.name+' is the champion');
await W2.p.waitForTimeout(1500);const ct=(await gnpOf(W2)).ct||{};ok(ct.tn===1,'the champion gets a tournament win: '+JSON.stringify(ct));
await go(C,'play');ok(/Champion/.test(await C.p.textContent('[data-otn]')),'everyone sees the champion');

// ---- My World: quests, farm, trading, street garden, music
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');await A.p.click('[data-mwnew]');await A.p.fill('#mwf [name=n]','Pip');await A.p.click('#mwf > button.btn');await A.p.waitForSelector('#world [data-mwp]');
ok(!!(await A.p.$('#mwquests'))&&(await A.p.$$('#mwquests .mwq')).length===5,'3 daily and 2 weekly quests');
await A.p.evaluate(()=>{const W=window.GN.mw();W.coins=200;W.pn={wheat:2,carrot:2};for(const k of Object.keys(W.qd.c||{}))delete W.qd.c[k];window.GN.redraw()});
const q0=await A.p.evaluate(()=>{const W=window.GN.mw();return document.querySelector('#mwquests .mwq small').textContent});
await A.p.evaluate(()=>{const W=window.GN.mw();for(const k of ['feed','play','cook','harv','mini','farm','hang','gift'])W.qd.c[k]=9;window.GN.redraw()});
await A.p.waitForSelector('[data-mwqc^="0|"]');const c0=await A.p.evaluate(()=>window.GN.mw().coins);await A.p.click('[data-mwqc^="0|"]');ok(await A.p.evaluate(c=>window.GN.mw().coins===c+15,c0),'claiming a daily quest pays 15 coins');
await A.p.click('#world .list [data-mwp]');await A.p.waitForSelector('#sh [data-mwa=feed]');const f0=await A.p.evaluate(()=>window.GN.mw().qw.c.feed||0);
await A.p.evaluate(()=>{window.GN.mw().people[0].f=10});await A.p.click('#sh [data-mwa=feed]');ok(await A.p.evaluate(f=>(window.GN.mw().qw.c.feed||0)===f+1,f0),'feeding counts towards the quests');await A.p.click('#sh [data-close]');
await A.p.click('[data-mwbuyan=chicken]');await A.p.click('[data-mwbuyan=cow]');ok(await A.p.evaluate(()=>window.GN.mw().an.length===2),'bought a chicken and a cow');
await A.p.evaluate(()=>{const W=window.GN.mw();W.an.forEach(a=>a.t-=7*36e5);window.GN.redraw()});await A.p.click('[data-mwan="0"]');await A.p.click('[data-mwan="1"]');
ok(await A.p.evaluate(()=>{const p=window.GN.mw().pn;return p.egg===1&&p.milk===1}),'collected an egg and milk');
await A.p.screenshot({path:SP+'gn36-farm.png',fullPage:true});
await A.p.click('[data-mwkitchen]');await A.p.click('#sh [data-mwcook=pancakes]');ok(await A.p.evaluate(()=>window.GN.mw().fd.pancakes===1&&!window.GN.mw().pn.egg),'cooked pancakes with egg, milk and wheat');await A.p.click('#sh [data-close]');
await A.p.click('[data-mwplant="0"]');ok(!(await A.p.$('#sh [data-mwseed="0|egg"]')),'eggs can’t be planted');await A.p.click('#sh [data-close]');
const mus=await A.p.evaluate(()=>localStorage.getItem('gn-mwmus'));await A.p.click('[data-mwmus]');ok(await A.p.evaluate(()=>localStorage.getItem('gn-mwmus')==='off')&&mus!=='off','music button mutes');
await A.p.waitForTimeout(3000);
// Bob makes a world and plants on the street
await go(B,'play');await B.p.click('[data-mwworld=""]');await B.p.waitForSelector('#world');await B.p.click('[data-mwnew]');await B.p.fill('#mwf [name=n]','Zed');await B.p.click('#mwf > button.btn');await B.p.waitForSelector('#world [data-mwp]');
await B.p.click('[data-mwstreet]');await B.p.waitForSelector('#street [data-mwsp]');await B.p.click('#street [data-mwsp]');await B.p.click('#sh [data-mwseed="s|carrot"]');
ok(await B.p.evaluate(()=>window.GN.mw().sp&&window.GN.mw().sp.k==='carrot'),'Bob planted carrots on the street');await B.p.waitForTimeout(3500);
// Alice trades and waters
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.click('[data-mwstreet]');await A.p.waitForSelector(`#street [data-mwspw="${B.uid}"]`,{timeout:15000});await A.p.click(`#street [data-mwspw="${B.uid}"]`);
await A.p.waitForFunction(()=>!document.querySelector('#street [data-mwspw]'));ok(true,'Alice watered Bob’s street plot (once)');
await A.p.screenshot({path:SP+'gn36-street.png'});
await A.p.click(`[data-mwvisit="${B.uid}"]`);await A.p.waitForSelector('[data-mwgifts]');await A.p.click('[data-mwgifts]');await A.p.waitForSelector('#sh [data-mwtrade="cr|carrot"]');
await A.p.click('#sh [data-mwtrade="cr|carrot"]');await A.p.waitForTimeout(500);await A.p.click('#sh [data-mwtrade="fd|pancakes"]');await A.p.waitForTimeout(500);
ok(await A.p.evaluate(()=>{const W=window.GN.mw();return W.pn.carrot===1&&!W.fd.pancakes}),'trading takes things out of Alice’s world');await A.p.screenshot({path:SP+'gn36-trade.png'});await A.p.click('#sh [data-close]');
await B.p.waitForTimeout(1500);await go(B,'play');await B.p.click('[data-mwworld=""]');await B.p.waitForSelector('#world');
await B.p.waitForFunction(()=>{const W=window.GN.mw();return W.pn.carrot===1&&W.fd.pancakes===1&&W.sp.w.length===1},null,{timeout:15000});ok(true,'Bob got the carrot, the pancakes and the watering');
await B.p.evaluate(()=>{window.GN.mw().sp.t-=4*36e5});await B.p.click('[data-mwstreet]');await B.p.waitForSelector('#street [data-mwspharv]');await B.p.click('#street [data-mwspharv]');
ok(await B.p.evaluate(()=>window.GN.mw().pn.carrot===4&&!window.GN.mw().sp),'street harvest gives 1 extra per friend who watered');

console.log('errors:',errs.length?errs:'none');ok(!errs.length,'no page errors');console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
