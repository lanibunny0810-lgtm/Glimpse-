// Game Night round 6: bean pockets, hide the cookie, spot the difference, memory race, picture relay, memory card packs,
// daily duel, seasons, doodle reactions (+ My World round 6).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5098);
const go=async(X,t)=>{for(const s of ['#local [data-lback]','[data-pzback]','.chead [data-back]','[data-otnback]','[data-mwback]','[data-stback]'])if(await X.p.$(s)){await X.p.click(s);await X.p.waitForTimeout(150)}await X.p.click(`.tabs [data-tab=${t}]`);await X.p.waitForTimeout(250)};
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const U='http://localhost:5098/games/';
(async()=>{
const b=await chromium.launch();const errs=[];fs.mkdirSync(SP,{recursive:true});
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @ '+String(e.stack||'').split('\n').slice(1,4).join(' < ')));p.on('dialog',d=>{errs.push(name+' dialog: '+d.message());d.dismiss()});
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});
  await p.click('[data-amode=up]');await p.fill('#af [name=name]',name);await p.fill('#af [name=email]',email);await p.fill('#af [name=pw]','sunshine123');await p.click('#af .btn');
  await p.waitForSelector('.tabs',{timeout:20000});
  const uid=await p.evaluate(()=>window.GN.state().uid);return{p,ctx,uid,name}}
const A=await person('Alice','alice50@example.com'),B=await person('Bob','bob50@example.com');
const add=async(X,Y)=>{await go(X,'friends');await X.p.waitForSelector(`[data-add="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-add="${Y.uid}"]`);await X.p.waitForTimeout(400)};
for(const [X,Y] of [[A,B],[B,A]])await add(X,Y);
await A.p.waitForFunction(b=>window.GN.state().friends.includes(b),B.uid,{timeout:15000});
const gnpOf=(X,u)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const d=await db.doc('gnp/'+u).get();return d.exists?d.data():null},u||X.uid);
const LS=()=>A.p.evaluate(()=>{const S=window.GN.localState();return S?{over:S.over,win:S.win,me:window.GN.lme(),data:S.data}:null});
const uncover=async()=>{if(await A.p.$('#local [data-uncover]'))await A.p.click('#local [data-uncover]')};

// ---- bean pockets against the hard computer, played to the end
await A.p.evaluate(()=>window.GN.lcpu('bp',2));await A.p.waitForSelector('#local .bpb');await A.p.screenshot({path:SP+'gn50-bp.png'});
{let st;for(let k=0;k<800;k++){st=await LS();if(!st||st.over)break;if(st.me==='L1'){await A.p.waitForTimeout(40);continue}
  let moved=false;for(const v of [0,1,2,3,4,5].sort(()=>Math.random()-.5))if(await A.p.evaluate(v=>window.GN.ltry(v),v)){moved=true;break}if(!moved)await A.p.waitForTimeout(50)}
 ok(st&&st.over,'a whole game of bean pockets against the computer finishes (score '+(st&&st.data.s)+', winner '+(st&&st.win)+')');
 ok(st&&(Math.max(...st.data.s)>24||st.data.s[0]+st.data.s[1]===48),'the game ends with more than 24 beans or all 48 counted')}
// tapping a pit sows the beans
await A.p.evaluate(()=>window.GN.r5.lstart('bp',['Ann','Ben']));await A.p.waitForSelector('#local button.bpp');await A.p.click('#local button.bpp >> nth=2');
{const st=await LS();ok(st.data.b[2]===0&&st.data.b[3]===5&&st.data.b[6]===5,'tapping pit 3 sows 4 beans to the right')}

// ---- hide the cookie on one phone
await A.p.evaluate(()=>window.GN.r5.lstart('hc',['Ann','Ben']));await uncover();await A.p.waitForSelector('#local [data-hcs]');
for(const i of [0,6,24])await A.p.click(`#local [data-hcs$="|${i}"]`);await A.p.screenshot({path:SP+'gn50-hc-hide.png'});await A.p.click('#local [data-hch]');
await uncover();await A.p.waitForSelector('#local [data-hcs]');for(const i of [12,13,14])await A.p.click(`#local [data-hcs$="|${i}"]`);await A.p.click('#local [data-hch]');await uncover();
// Ann digs: 7 is next to 6 → hot, 0 is a cookie
await A.p.waitForSelector('#local .hcg button[data-gm]');
{const t=async(i)=>{await A.p.evaluate(i=>window.GN.ltry(i),i);await uncover()};
 await t(2);let st=await LS();ok(st.data.g[0][0][1]===2,'digging 2 away from a cookie says warm');
 await t(4);await t(13);st=await LS();ok(st.data.g[1][0][0]===4&&st.data.g[0].length===2&&st.data.f[0]===1,'finding a cookie gives another dig');
 await t(12);await t(14);st=await LS();ok(st.over&&st.win===0,'finding all 3 cookies wins');await A.p.screenshot({path:SP+'gn50-hc.png'})}

// ---- memory card packs + memory race + spot the difference in a chat
await go(A,'me');await A.p.waitForSelector('[data-mmpk=space]');await A.p.click('[data-mmpk=space]');ok(await A.p.evaluate(()=>window.GN.r6.mmPack()==='space'),'picked the space memory cards');
await A.p.evaluate(()=>window.GN.r5.lstart('mm',['Ann','Ben']));await A.p.waitForSelector('#local .mm');
{const st=await LS();const sp=['🚀','⭐','🌙','☀️','🪐','👽','☄️','☁️'];ok(st.data.c.every(e=>sp.includes(e)),'memory match deals space cards: '+[...new Set(st.data.c)].join(''))}
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');await A.p.click('.chead [data-games]');await A.p.click('#sh [data-startin=ms]');
await A.p.waitForSelector('.gc.g-ms [data-mss]');await A.p.click('.gc.g-ms [data-mss]');await A.p.waitForSelector('#gno .msg');
async function solveMs(X,deck){const by={};deck.forEach((e,i)=>(by[e]=by[e]||[]).push(i));
  for(const [a,b2] of Object.values(by)){await X.p.click(`#gno [data-msc="${a}"]`);await X.p.click(`#gno [data-msc="${b2}"]`);await X.p.waitForTimeout(60)}}
const msDeck=X=>X.p.evaluate(o=>{const S=Object.values(window.GN.gameState('dm',o)).filter(S=>S.y==='ms').pop();return S.data.c},X===A?B.uid:A.uid);
const ddD=X=>X.p.evaluate(()=>window.GN.r6.ddDeck(Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5)));
await solveMs(A,await msDeck(A));await A.p.waitForTimeout(300);ok(!(await A.p.$('#gno')),'Alice matched every pair in the memory race');
await go(B,'chats');await B.p.click(`[data-open="dm:${A.uid}"]`);await B.p.waitForSelector('.gc.g-ms [data-mss]',{timeout:15000});await B.p.click('.gc.g-ms [data-mss]');await B.p.waitForSelector('#gno .msg');
await solveMs(B,await msDeck(B));await A.p.waitForFunction(()=>/flips/.test(document.querySelector('.gc.g-ms')?.textContent||''),null,{timeout:15000});ok(true,'memory race shows both times and flips');
// spot the difference
await A.p.click('.chead [data-games]');await A.p.click('#sh [data-startin=sd]');await A.p.waitForSelector('.gc.g-sd [data-sds]');await A.p.click('.gc.g-sd [data-sds]');await A.p.waitForSelector('#gno .sdp');
await A.p.screenshot({path:SP+'gn50-sd.png'});
{const df=await A.p.evaluate(b=>{const S=Object.values(window.GN.gameState('dm',b)).find(S=>S.y==='sd');return S.data.df},B.uid);
 const other=[...Array(12).keys()].find(i=>!df.includes(i));await A.p.click(`#gno .sdp [data-sdc="${other}"] >> nth=0`);
 for(const i of df)await A.p.click(`#gno .sdp [data-sdc="${i}"] >> nth=0`);ok(!(await A.p.$('#gno')),'found all 5 differences');
 await B.p.waitForSelector('.gc.g-sd [data-sds]',{timeout:15000});await B.p.click('.gc.g-sd [data-sds]');for(const i of df)await B.p.click(`#gno .sdp [data-sdc="${i}"] >> nth=1`);
 await A.p.waitForFunction(()=>/miss/.test(document.querySelector('.gc.g-sd')?.textContent||''),null,{timeout:15000});ok(/1 miss(?!es)/.test(await A.p.textContent('.gc.g-sd')),'a wrong tap counts as a miss')}
// doodle reactions
await A.p.click('.gc.g-sd [data-rxo]').catch(()=>{});
{const has=await A.p.$('.rxp [data-e="🐸"] svg.rxd');ok(!!has,'doodle reactions are in the picker');if(has){await A.p.click('.rxp [data-e="🐸"]');await B.p.waitForSelector('.rc svg.rxd',{timeout:15000});ok(true,'Bob sees the doodle reaction')}}

// ---- daily duel
await go(A,'play');await A.p.waitForSelector('[data-ddplay]');await A.p.click('[data-ddplay]');await A.p.waitForSelector('#gno .msg');await solveMs(A,await ddD(A));
await A.p.waitForFunction(()=>/Daily duel/.test(document.body.textContent)&&/done!/.test(document.body.textContent),null,{timeout:10000});
await A.p.waitForTimeout(800);{const g=await gnpOf(A);ok(g.dd&&g.dd.t>0&&g.dd.f>=16,'daily duel time saved: '+JSON.stringify(g.dd))}
await go(B,'play');await B.p.waitForSelector('[data-ddplay]');await B.p.click('[data-ddplay]');await solveMs(B,await ddD(B));
await B.p.waitForFunction(()=>/You beat|quicker today/.test(document.body.textContent),null,{timeout:15000});ok(true,'Bob sees how he did against Alice: '+(await B.p.textContent('.ddc p')).slice(0,60));
ok(await A.p.evaluate(()=>JSON.stringify(window.GN.r6.ddDeck(5))===JSON.stringify(window.GN.r6.ddDeck(5))&&window.GN.r6.ddDeck(5).length===16),'the duel deck is the same for everyone each day');

// ---- seasons: the memory race / spot the difference results count
await go(A,'friends');await A.p.waitForSelector('.ssn');{const t=await A.p.textContent('.ssn');ok(/Season \d+/.test(t)&&/pts/.test(t),'season table on the Friends tab: '+t.replace(/\s+/g,' ').slice(0,80))}
{const pts=await A.p.evaluate(([a,b])=>{const s=window.GN.r6.seasonOfT(Date.now());return window.GN.r6.seasonPts(a,s)+window.GN.r6.seasonPts(b,s)},[A.uid,B.uid]);ok(pts>=4,'season points from the two chat games: '+pts)}

// ---- picture relay on one phone
await A.p.evaluate(()=>window.GN.r5.lstart('pr',['Ann','Ben','Cat']));
const drawRelay=async()=>{await uncover();await A.p.waitForSelector('#local [data-prd]');await A.p.click('#local [data-prd]');await A.p.waitForSelector('#pad');
  const bb=await A.p.locator('#pad').boundingBox();await A.p.mouse.move(bb.x+40,bb.y+40);await A.p.mouse.down();await A.p.mouse.move(bb.x+150,bb.y+120,{steps:6});await A.p.mouse.up();await A.p.click('[data-pdone]')};
await drawRelay();await uncover();await A.p.waitForSelector('#local .prg input');await A.p.fill('#local .prg input','a happy cat');await A.p.click('#local [data-prgs]');
await uncover();await A.p.waitForSelector('#local [data-prd]');ok(/a happy cat/.test(await A.p.textContent('#local')),'the next player draws the guess');await drawRelay();await uncover();
await A.p.click('#local [data-v*=end]');await A.p.waitForSelector('#local .prch');{const t=await A.p.textContent('#local .prch');ok(/a happy cat/.test(t)&&(await A.p.$$('#local .prch img')).length===2,'the whole relay is shown at the end')}
await A.p.screenshot({path:SP+'gn50-pr.png'});
// ---- My World round 6
const mkPerson=(X,id,n,pet)=>X.p.evaluate(([id,n,pet])=>{const W=window.GN.mw();W.coins=500;W.people.push({id,n,sk:0,hs:0,hc:0,oc:0,ac:0,xp:300,f:50,u:50,s:50,t:Date.now(),b:Date.now(),zz:0,fr:{},pet:{k:pet,n:pet==='dog'?'Rex':'Mittens',c:1,px:0},ot:0,vh:'',sh:0,job:'',bdd:0});window.GN.redraw()},[id,n,pet]);
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');await mkPerson(A,'a1','Pip','dog');await A.p.waitForSelector('#world [data-mwp]');
// weather play
await A.p.click('[data-mwwp]');await A.p.waitForSelector('#mwscene .mw6d');{const W=await A.p.evaluate(()=>window.GN.mw());ok(W.wp&&W.wp.k&&W.people[0].u>=75&&!(await A.p.$('[data-mwwp]')),'weather play: '+W.wp.k+', fun up, once a day')}
// festival (pretend it's Saturday)
await A.p.evaluate(()=>{window.__gd=Date.prototype.getDay;Date.prototype.getDay=function(){return 6};window.GN.redraw()});await A.p.waitForSelector('#mwscene .mwbunt');
await A.p.click('[data-mwfest]');await A.p.waitForSelector('#sh [data-mwrt]');await A.p.screenshot({path:SP+'gn50-fest.png'});await A.p.click('#sh [data-mwrt]');
for(let k=0;k<5;k++){await A.p.waitForFunction(()=>{const b=document.getElementById('mwrtb');return b&&Math.abs(parseFloat(b.style.left)-50)<4},null,{timeout:8000,polling:10});await A.p.click('#sh [data-mwrtt]')}
await A.p.waitForSelector('#sh [data-mwrt]');{const W=await A.p.evaluate(()=>window.GN.mw());ok(W.fs.n===1&&W.fs.b>=3,'ring toss: '+W.fs.b+'/5');ok(W.items.some(x=>x.k==='ferris'),'won the festival wheel')}
await A.p.click('#sh [data-mwfood=floss]');await A.p.click('#sh [data-close]');await A.p.evaluate(()=>{Date.prototype.getDay=window.__gd;window.GN.redraw()});
// pet homes + treats
await A.p.click('[data-mwshop]');await A.p.click('#sh [data-mwcat=pethome]');await A.p.click('#sh [data-mwbuy=doghouse]');ok(await A.p.evaluate(()=>window.GN.mw().items.some(x=>x.k==='doghouse')),'bought a dog house');
if(await A.p.$('#sh [data-mwcat=pet]')===null){await A.p.click('[data-mwshop]')}await A.p.click('#sh [data-mwcat=pet]');await A.p.click('#sh [data-mwtreat]');ok(await A.p.evaluate(()=>window.GN.mw().people[0].pet.px===1),'pet treats teach a trick point');
if(await A.p.$('#sh [data-close]'))await A.p.click('#sh [data-close]');
// new wallpaper and floor inside the tent
await A.p.click('[data-mwroom="0"]');await A.p.waitForSelector('#sh [data-mwpatn="5"]');await A.p.click('#sh [data-mwpatn="5"]');await A.p.click('#sh [data-mwfp="3"]');
{const r=await A.p.evaluate(()=>window.GN.mw().items[0].r);ok(r&&r.p===5&&r.fp===3,'flower wallpaper and a rug: '+JSON.stringify(r))}await A.p.screenshot({path:SP+'gn50-room.png'});await A.p.click('#sh [data-close]');
await A.p.waitForTimeout(3500);
// Bob sends his cat to visit, then takes the bus
await go(B,'play');await B.p.click('[data-mwworld=""]');await B.p.waitForSelector('#world');await mkPerson(B,'b1','Bo','cat');await B.p.waitForTimeout(3500);
await B.p.click('[data-mwstreet]');await B.p.waitForSelector(`[data-mwvisit="${A.uid}"]`,{timeout:15000});ok(!!(await B.p.$('#street .mwbus')),'the bus drives along the street');await B.p.screenshot({path:SP+'gn50-street.png'});
await B.p.click(`[data-mwvisit="${A.uid}"]`);await B.p.waitForSelector('[data-mwpvo]');ok(!!(await B.p.$('#mwscene .mw6d')),'Bob sees Alice’s weather fun');
await B.p.click('[data-mwpvo]');await B.p.click('#sh [data-mwpv="b1"]');await B.p.waitForTimeout(1500);
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#mwscene .mwvisit',{timeout:15000});ok(/Mittens/.test(await A.p.textContent('#mwscene .mwvisit')),'Mittens is visiting Alice’s world');await A.p.screenshot({path:SP+'gn50-visit.png'});
await B.p.click('[data-mwback]');await go(B,'play');await B.p.click('[data-mwworld=""]');await B.p.click('[data-mwstreet]');await B.p.waitForSelector('[data-mwbus]',{timeout:15000});await B.p.click('[data-mwbus]');
await B.p.waitForSelector('#world');ok(/Alice/.test(await B.p.textContent('#world h1')),'the bus stops at Alice’s world');
console.log('errors:',errs.length?errs:'none');ok(!errs.length,'no page errors');console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
