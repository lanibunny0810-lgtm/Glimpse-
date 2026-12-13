// Game Night (games/): sign up, friends, chats, groups and every online game.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5078);
const go=async(X,t)=>{if(await X.p.$('.chead [data-back]'))await X.p.click('.chead [data-back]');await X.p.click(`.tabs [data-tab=${t}]`)};
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const U='http://localhost:5078/games/';
(async()=>{
const b=await chromium.launch();const errs=[];fs.mkdirSync(SP,{recursive:true});
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('dialog',d=>{errs.push(name+' dialog: '+d.message());d.dismiss()});
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});
  await p.click('[data-amode=up]');await p.fill('#af [name=name]',name);await p.fill('#af [name=email]',email);await p.fill('#af [name=pw]','sunshine123');await p.click('#af .btn');
  await p.waitForSelector('.tabs',{timeout:20000});
  const uid=await p.evaluate(()=>window.GN.state().uid);return{p,ctx,uid,name}}
const A=await person('Alice','alice31@example.com');
ok(/Game/.test(await A.p.textContent('h1')),'sign up goes straight to the games');
const prof=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');for(let i=0;i<20;i++){const d=await db.doc('people/'+uid).get();if(d.exists)return d.data();await new Promise(r=>setTimeout(r,300))}return null},A.uid);
ok(prof&&prof.name==='Alice'&&Array.isArray(prof.following)&&prof.handle,'a Glimpse profile is made with the name '+JSON.stringify(prof&&{n:prof.name,h:prof.handle}));
await A.p.screenshot({path:SP+'gn-play.png'});
const B=await person('Bob','bob31@example.com'),C=await person('Cara','cara31@example.com');
// ---- friends
const add=async(X,Y)=>{await go(X,'friends');await X.p.waitForSelector(`[data-add="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-add="${Y.uid}"]`);await X.p.waitForTimeout(400)};
await add(A,B);
await B.p.waitForFunction(()=>/\d/.test(document.querySelector('.tabs [data-tab=friends]').textContent),null,{timeout:15000});ok(true,'Friends button has a badge');await go(B,'friends');
await B.p.waitForFunction(()=>/Want to be friends/.test(document.body.textContent),null,{timeout:15000});ok(true,'friend request shows for Bob');;
await B.p.click(`[data-add="${A.uid}"]`);
await A.p.waitForFunction(b=>window.GN.state().friends.includes(b),B.uid,{timeout:15000});ok(true,'adding back makes them friends');
await add(A,C);await add(C,A);await add(B,C);await add(C,B);
await A.p.fill('#q','zzz');await A.p.waitForTimeout(200);ok(/Nobody by that name/.test(await A.p.textContent('#res')),'search filters people');
await A.p.screenshot({path:SP+'gn-friends.png'});
// ---- 1:1 chat
await go(A,'chats');await A.p.waitForSelector(`[data-open="dm:${B.uid}"]`,{timeout:15000});await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');
await A.p.fill('#msgin','hi bob! 👋');await A.p.press('#msgin','Enter');
await go(B,'chats');await B.p.waitForSelector(`.item.unread[data-open="dm:${A.uid}"]`,{timeout:15000});ok(true,'Bob sees an unread chat');
await B.p.click(`[data-open="dm:${A.uid}"]`);await B.p.waitForFunction(()=>/hi bob!/.test(document.querySelector('#msgs').textContent),null,{timeout:15000});ok(true,'message arrives');
await B.p.click('[data-stkt]');await B.p.click('[data-stk="🥳"]');await A.p.waitForFunction(()=>/🥳/.test(document.querySelector('#msgs').textContent),null,{timeout:15000});ok(true,'stickers');
const card=(X,y)=>X.p.evaluate(y=>{const c=[...document.querySelectorAll('#msgs .gc.g-'+y)].pop();return c?c.textContent.replace(/\s+/g,' '):''},y);
const waitCard=(X,y,re)=>X.p.waitForFunction(([y,re])=>new RegExp(re).test(([...document.querySelectorAll('#msgs .gc.g-'+y)].pop()||{}).textContent||''),[y,re],{timeout:15000});
const tap=async(X,sel)=>{await X.p.waitForSelector(sel,{timeout:15000});await X.p.click(sel)};
const start=async(X,y)=>{await X.p.click('.chead [data-games]');await X.p.click(`#sh [data-startin=${y}]`)};
// tic-tac-toe
await start(A,'xo');await waitCard(B,'xo','Waiting for Alice');ok(true,'Bob sees the new tic-tac-toe');
await waitCard(A,'xo','Your turn');
for(const [X,i] of [[A,0],[B,4],[A,1],[B,8],[A,2]])await tap(X,`.gc.g-xo [data-v="${i}"]`);
await waitCard(B,'xo','Alice wins');await waitCard(A,'xo','You win');ok(true,'tic-tac-toe win for both');
ok((await A.p.$$('.gc.g-xo')).length===1,'one card per game');
await A.p.waitForTimeout(2000);
const rec=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');const d=await db.doc('gnp/'+uid).get();return d.exists?d.data().rec:null},A.uid);
ok(Array.isArray(rec)&&rec.length===1&&rec[0].endsWith('|xo|w|'+B.uid),'win recorded '+JSON.stringify(rec));
await A.p.waitForTimeout(3000);await A.p.evaluate(()=>document.querySelector('.gc.g-xo').scrollIntoView({block:'center'}));await A.p.screenshot({path:SP+'gn-xo.png'});
// four in a row: Bob starts
await start(B,'c4');for(const [X,c] of [[B,3],[A,3],[B,4],[A,4],[B,5],[A,5],[B,6]])await tap(X,`.gc.g-c4 .col[data-v="${c}"]`);
await waitCard(A,'c4','Bob wins');ok(true,'four in a row');
// rock paper scissors
await start(A,'rps');
for(const [a,bb] of [[0,2],[1,1],[1,0]]){await tap(A,`.gc.g-rps [data-v="${a}"]`);await tap(B,`.gc.g-rps [data-v="${bb}"]`);await A.p.waitForTimeout(600)}
await waitCard(B,'rps','Alice wins');ok(true,'rock paper scissors: first to 2');
// memory: Alice picks two cards that don't match (or do), turn passes properly
await start(A,'mm');await waitCard(B,'mm','Waiting for Alice');
const deck=await A.p.evaluate(()=>{const g=Object.values(window.GN.gameState(window.GN.state().chatKind,window.GN.state().chatId)).find(S=>S.y==='mm'&&!S.over);return g.data.c});
const pairOf=i=>deck.findIndex((e,j)=>j!==i&&e===deck[i]);const miss=deck.findIndex((e,j)=>j>0&&e!==deck[0]);
await tap(A,'.gc.g-mm [data-mm][data-v="0"]');await tap(A,`.gc.g-mm [data-mm][data-v="${miss}"]`);
await waitCard(B,'mm','Your turn');ok(true,'memory: a miss passes the turn');
await tap(B,'.gc.g-mm [data-mm][data-v="0"]');await tap(B,`.gc.g-mm [data-mm][data-v="${pairOf(0)}"]`);
await waitCard(A,'mm','Bob 1');ok(/Waiting for Bob/.test(await card(A,'mm')),'memory: a match scores and goes again');
await B.p.screenshot({path:SP+'gn-mm.png'});
// dots and boxes: draw two lines
await start(B,'db');await tap(B,'.gc.g-db line.hit[data-v="0"]');await tap(A,'.gc.g-db line.hit[data-v="3"]');await waitCard(B,'db','Your turn');ok(true,'dots and boxes lines');
// would you rather
await start(A,'wy');await tap(B,'.gc.g-wy button[data-v="0"]');await waitCard(A,'wy','1 answered');ok(!/Bob/.test(await card(A,'wy')),'can’t see answers before picking');
await tap(A,'.gc.g-wy button[data-v="0"]');await waitCard(A,'wy','Same brain');ok(/Bob/.test(await card(A,'wy')),'see picks after answering');
// balloon words: both guess
await start(A,'hm');const word=await A.p.evaluate(()=>Object.values(window.GN.gameState(window.GN.state().chatKind,window.GN.state().chatId)).find(S=>S.y==='hm').data.w);
let i=0;for(const ch of [...new Set(word)]){await tap(i++%2?A:B,`.gc.g-hm .kb [data-v='"${ch}"']`);await (i%2?A:B).p.waitForTimeout(300)}
await waitCard(A,'hm','saved the balloons');ok(true,'balloon words solved together');
// ---- new games
const gs=(X,y)=>X.p.evaluate(y=>Object.values(window.GN.gameState(window.GN.state().chatKind,window.GN.state().chatId)).filter(S=>S.y===y&&!S.over).pop(),y);
// sea battle: a hit fires again, a miss passes the turn
await start(A,'sb');await waitCard(A,'sb','Your turn');let sb=await gs(A,'sb');
const hitC=sb.data.f[1][0],missC=[...Array(36).keys()].find(i=>!sb.data.f[1].includes(i));
await tap(A,`.gc.g-sb button[data-v="${hitC}"]`);await waitCard(A,'sb','💥');ok(/Your turn/.test(await card(A,'sb')),'sea battle: a hit shows 💥 and you go again');
await tap(A,`.gc.g-sb button[data-v="${missC}"]`);await waitCard(B,'sb','Your turn');ok(true,'sea battle: a miss passes the turn');
await B.p.screenshot({path:SP+'gn-sb.png'});
// flip
await start(A,'rv');await tap(A,'.gc.g-rv button[data-v]');await waitCard(B,'rv','Your turn');await tap(B,'.gc.g-rv button[data-v]');await waitCard(A,'rv','Your turn');
const rv=await gs(A,'rv');ok(rv.data.b.filter(x=>x>=0).length===6,'flip: discs placed and flipped');
await A.p.screenshot({path:SP+'gn-rv.png'});
// pig
await start(A,'pig');await tap(A,'.gc.g-pig [data-pig]');await A.p.waitForTimeout(800);
let pg=await gs(A,'pig');if(pg.data.tt>0)await tap(A,'.gc.g-pig [data-v=\'"h"\']');
await waitCard(B,'pig','Your turn');pg=await gs(B,'pig');ok(pg.data.sc[0]+0>=0&&pg.turn===1,'pig: roll, then keep (or bust) passes the turn');
// trivia
await start(A,'tv');await tap(B,'.gc.g-tv button[data-v="0"]');await waitCard(A,'tv','1 answered');await tap(A,'.gc.g-tv button[data-v="1"]');
await waitCard(A,'tv','Bob');await tap(A,'.gc.g-tv [data-v^=\'{"q"\']');await waitCard(B,'tv','Question 2');ok(true,'trivia: answers show after you answer, then the next question');
// never have I ever
await start(A,'nh');await tap(B,'.gc.g-nh button[data-v="0"]');await waitCard(A,'nh','your go');await tap(A,'.gc.g-nh button[data-v="1"]');await waitCard(A,'nh','Bob');ok(true,'never have I ever');
// most likely to
await start(A,'ml');await tap(A,`.gc.g-ml button[data-v='"${B.uid}"']`);await tap(B,`.gc.g-ml button[data-v='"${B.uid}"']`);await waitCard(A,'ml','2 votes');ok(/👑/.test(await card(A,'ml')),'most likely to: votes and a crown');
await A.p.screenshot({path:SP+'gn-ml.png'});
// truth or dare
await A.p.click('.chead [data-games]');await A.p.click('#sh [data-heat="1"]');await A.p.click('#sh [data-startin=td]');
await waitCard(B,'td','truth or dare');await tap(B,'.gc.g-td [data-td=t]');await waitCard(B,'td','Truth');await tap(B,'.gc.g-td [data-td=ok]');
await waitCard(A,'td','Your turn: truth or dare');ok(/Bob ✓1/.test(await card(A,'td')),'truth or dare passes the turn and keeps score');
await A.p.screenshot({path:SP+'gn-td.png',fullPage:false});
// give up
await start(A,'xo');await tap(A,'.gc.g-xo [data-quit]');await tap(A,'.gc.g-xo [data-quit]');await waitCard(B,'xo','You win');ok(true,'giving up hands the win over');
// your turn list
await go(B,'play');
await B.p.waitForFunction(()=>/Your turn/.test(document.body.textContent)&&/Dots & boxes/.test(document.body.textContent),null,{timeout:15000});ok(true,'Play tab lists games where it’s your turn');
await B.p.waitForTimeout(3000);await B.p.screenshot({path:SP+'gn-turns.png',fullPage:true});
// ---- group
await go(A,'chats');await A.p.click('[data-newgroup]');await A.p.waitForSelector('#gf');
await A.p.fill('#gf [name=name]','Crew');await A.p.check(`#gf [name=mem][value="${B.uid}"]`);await A.p.check(`#gf [name=mem][value="${C.uid}"]`);await A.p.click('#gf .btn');
await A.p.waitForSelector('#msgin');await A.p.fill('#msgin','welcome to the crew');await A.p.press('#msgin','Enter');
for(const X of [C,B]){await go(X,'chats');await X.p.waitForSelector('[data-open^="group:"]',{timeout:15000});await X.p.click('[data-open^="group:"]');
  await X.p.waitForFunction(()=>/welcome to the crew/.test(document.querySelector('#msgs').textContent),null,{timeout:15000})}
ok(true,'group chat reaches everyone');
await start(A,'xo');await waitCard(C,'xo','Waiting for Alice');await tap(A,'.gc.g-xo [data-v="0"]');await waitCard(C,'xo','Your turn! Tap to join');ok(true,'group: anyone can join as ◯');await tap(C,'.gc.g-xo [data-v="4"]');
await waitCard(B,'xo','Waiting for Alice');ok(!(await B.p.$('.gc.g-xo button[data-v]')),'group: once Cara joins, Bob just watches');
await C.p.screenshot({path:SP+'gn-group.png'});
// leave
await B.p.click('.chead [data-info]');await B.p.click('#sh [data-leave]');await B.p.click('#sh [data-leave]');
await A.p.waitForFunction(()=>Object.values(window.GN.state().groups)[0].members.length===2,null,{timeout:15000});ok(true,'leaving a group');
// ---- me
await go(C,'me');await C.p.click('[data-av="🦄"]');
await A.p.waitForFunction(c=>/🦄/.test(document.querySelector(`.chead`).textContent+document.body.innerHTML),C.uid,{timeout:15000}).catch(()=>{});
await go(A,'me');await A.p.waitForSelector('.stats');
ok(/Tic-tac-toe/.test(await A.p.textContent('.panel:nth-of-type(3)'))||/Tic-tac-toe/.test(await A.p.textContent('body')),'Me tab shows the game record');
ok((await A.p.$$('.shelf div:not(.off)')).length>=1,'a trophy is earned');
await A.p.screenshot({path:SP+'gn-me.png',fullPage:true});
// ---- on one phone
const lcard=()=>A.p.evaluate(()=>(document.querySelector('#local .gc')||{}).textContent||'');
const waitL=re=>A.p.waitForFunction(re=>new RegExp(re).test((document.querySelector('#local .gc')||{}).textContent||''),re,{timeout:10000});
const local=async(y,names)=>{if(await A.p.$('#local [data-lback]')){await A.p.click('#local [data-lback]');await A.p.waitForSelector('.tabs')}await go(A,'play');await A.p.click(`.gcard[data-pick=${y}]`);await A.p.click('#sh [data-local]');await A.p.waitForSelector('#lf');
  if(names){while((await A.p.$$('#lf [name=pn]')).length<names.length)await A.p.click('#lf [data-ladd]');const ins=await A.p.$$('#lf [name=pn]');for(let i=0;i<names.length;i++)await ins[i].fill(names[i])}
  await A.p.click('#lf .btn')};
await local('xo',['Maya','Sam']);await waitL('Maya’s turn');ok(true,'one phone: tic-tac-toe starts with the first player');
for(const i of [0,4,1,8,2])await A.p.click(`#local .gc button[data-v="${i}"]`);await waitL('Maya wins');ok(true,'one phone: tic-tac-toe win, named');
await A.p.screenshot({path:SP+'gn-local-xo.png'});
await local('rps',['Maya','Sam']);await A.p.click('#local .gc button[data-v="0"]');await waitL('Pass the phone to Sam');ok(true,'one phone: secret pick hides behind “pass the phone”');
await A.p.screenshot({path:SP+'gn-local-pass.png'});
await A.p.click('#local [data-uncover]');await waitL('Sam');ok(!/You picked/.test(await lcard()),'Sam can’t see Maya’s pick');await A.p.click('#local .gc button[data-v="1"]');
await A.p.waitForTimeout(300);ok(/won that round/.test(await lcard())||/Pass the phone/.test(await lcard()),'round resolves');
await local('nh',['Maya','Sam','Jo']);for(let k=0;k<3;k++){const c=await lcard();if(/Pass the phone/.test(c))await A.p.click('#local [data-uncover]');await A.p.click('#local .gc button[data-v="0"]');await A.p.waitForTimeout(200)}
await waitL('Jo');ok(/Maya/.test(await lcard())&&/Sam/.test(await lcard()),'one phone: never have I ever with 3 players reveals everyone');
await A.p.click('#local [data-lback]');await A.p.waitForSelector('.tabs');ok(true,'back to the games');
// ---- themes
await go(A,'me');
await A.p.click('[data-skin=ocean]');await A.p.click('[data-pat=hearts]');
ok((await A.p.evaluate(()=>document.documentElement.style.getPropertyValue('--paper'))).includes('#eef7ff'),'picking a colour changes the paper');
ok((await A.p.evaluate(()=>document.documentElement.style.getPropertyValue('--pm'))).includes('path'),'picking a pattern changes the paper pattern');
await A.p.screenshot({path:SP+'gn-theme-ocean.png'});
await A.p.click('[data-skin=custom]');await A.p.waitForSelector('#hue');await A.p.waitForTimeout(800);
await A.p.$eval('#hue',el=>{el.value='130';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});
ok((await A.p.evaluate(()=>document.documentElement.style.getPropertyValue('--paper'))).includes('hsl(130'),'your own colour from the slider');
await A.p.click('[data-theme=dark]');await A.p.waitForTimeout(1500);
const th=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');return(await db.doc('gnp/'+uid).get()).data().th},A.uid);
ok(th&&th.s==='custom'&&th.h===130&&th.p==='hearts'&&th.m==='dark','theme saved to your account '+JSON.stringify(th));
await A.p.evaluate(()=>scrollTo(0,0));await A.p.screenshot({path:SP+'gn-theme-dark.png'});
const A2=await b.newContext({viewport:{width:420,height:860}}),p2=await A2.newPage();await p2.goto(U);await p2.waitForSelector('#af');
await p2.fill('#af [name=email]','alice31@example.com');await p2.fill('#af [name=pw]','sunshine123');await p2.click('#af .btn');await p2.waitForSelector('.tabs',{timeout:20000});
await p2.waitForFunction(()=>document.documentElement.style.getPropertyValue('--paper').includes('hsl(130'),null,{timeout:15000});ok(true,'your theme follows you to another phone');
await p2.goto(U+'party.html');await p2.waitForSelector('.gcard');ok((await p2.evaluate(()=>document.documentElement.style.getPropertyValue('--paper'))).includes('hsl(130'),'party page uses your theme too');
await p2.screenshot({path:SP+'gn-theme-party.png'});
// ---- profile picture
await go(A,'me');await A.p.waitForSelector('[data-pickpic]');
const png=await A.p.evaluate(()=>{const c=document.createElement('canvas');c.width=300;c.height=200;const x=c.getContext('2d');x.fillStyle='#e85';x.fillRect(0,0,300,200);x.fillStyle='#38c';x.fillRect(100,50,100,100);return c.toDataURL('image/png').split(',')[1]});
await A.p.setInputFiles('#picf',{name:'me.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
await A.p.waitForSelector('.panel .av.l.ph img',{timeout:20000});
const pic=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');for(let i=0;i<20;i++){const d=(await db.doc('gnp/'+uid).get()).data();if(d&&d.pic)return d.pic;await new Promise(r=>setTimeout(r,300))}return''},A.uid);
ok(/^\/_blob\//.test(pic),'profile photo saved '+pic);
await A.p.waitForFunction(()=>{const i=document.querySelector('.panel .av.l.ph img');return i&&i.complete&&i.naturalWidth>0},null,{timeout:15000}).then(()=>ok(true,'your photo shows'),()=>ok(false,'your photo shows'));
await A.p.evaluate(()=>scrollTo(0,0));await A.p.screenshot({path:SP+'gn-pic.png'});
await go(B,'friends');await B.p.waitForSelector('.av.ph img',{timeout:15000});ok(true,'friends see your photo');
await B.p.screenshot({path:SP+'gn-pic-friend.png'});
await A.p.click('[data-nopic]');await A.p.waitForTimeout(800);ok(!(await A.p.$('.panel .av.l.ph')),'back to your sticker');
// ---- party games page
await A.p.goto(U+'party.html');await A.p.waitForSelector('.gcard');ok(true,'party games page loads');
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
await b.close();srv.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)
})().catch(e=>{console.log('CRASH',e);process.exit(1)});
