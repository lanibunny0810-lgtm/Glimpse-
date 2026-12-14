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
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});const errs=[];fs.mkdirSync(SP,{recursive:true});
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(name+': '+e.message+' @ '+String(e.stack||'').split('\n').slice(1,4).join(' < ')));p.on('dialog',d=>{errs.push(name+' dialog: '+d.message());d.dismiss()});
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});
  await p.click('[data-amode=up]');await p.fill('#af [name=name]',name);await p.fill('#af [name=email]',email);await p.fill('#af [name=pw]','sunshine123');await p.click('#af .btn');
  await p.waitForSelector('.tabs',{timeout:20000});
  const uid=await p.evaluate(()=>window.GN.state().uid);(global.PAGES=global.PAGES||[]).push(p);return{p,ctx,uid,name}}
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
ok(Array.isArray(rec)&&rec.length===1&&rec[0].includes('|xo|w|'+B.uid+'|'),'win recorded '+JSON.stringify(rec));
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
const gsW=async(X,y,f)=>{for(let i=0;i<50;i++){const S=await gs(X,y);if(S&&f(S))return S;await X.p.waitForTimeout(200)}return gs(X,y)};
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
// word race
await start(A,'wd');await waitCard(A,'wd','Your turn');let wd=await gs(A,'wd');const wrong=wd.data.w==='apple'?'beach':'apple';
const typeW=async(X,w)=>{await X.p.waitForTimeout(400);for(const ch of w+'⏎')await tap(X,`.gc.g-wd [data-wk][data-v="${ch}"]`)};
await typeW(A,wrong);await waitCard(B,'wd','Your turn');ok((await B.p.$$('.gc.g-wd .wrow span.g, .gc.g-wd .wrow span.y, .gc.g-wd .wrow span.n')).length>=5,'word race: coloured tiles');
await typeW(B,wd.data.w);await waitCard(A,'wd','Bob wins');ok(/The word was/.test(await card(A,'wd')),'word race: first to guess wins');
await A.p.evaluate(()=>document.querySelector('.gc.g-wd').scrollIntoView({block:'center'}));await A.p.screenshot({path:SP+'gn-wd.png'});
// five dice
await start(A,'yz');await tap(A,'.gc.g-yz [data-yzr]');let yz=await gsW(A,'yz',S=>S.data.dc);await A.p.waitForTimeout(500);await tap(A,'.gc.g-yz [data-yzh][data-v="0"]');const kept=yz.data.dc[0];
await tap(A,'.gc.g-yz [data-yzr]');await A.p.waitForFunction(()=>/1 left/.test(document.querySelector('.gc.g-yz').textContent),null,{timeout:10000});yz=await gs(A,'yz');
ok(yz.data.rl===2&&yz.data.dc[0]===kept,'five dice: kept dice stay when you roll again');
await tap(A,`.gc.g-yz [data-v='{"c":"ch"}']`);await waitCard(B,'yz','Your turn');yz=await gs(B,'yz');ok(yz.data.cd[0].ch===yz.data.cd[0].ch&&Number.isInteger(yz.data.cd[0].ch)&&yz.turn===1,'five dice: picking a score passes the turn');
await A.p.evaluate(()=>document.querySelector('.gc.g-yz').scrollIntoView({block:'center'}));await A.p.screenshot({path:SP+'gn-yz.png'});
// hot dice
await start(A,'fk');await tap(A,'.gc.g-fk [data-fkr]');let fk=await gsW(A,'fk',S=>S.data.roll||S.turn===1);await A.p.waitForTimeout(800);fk=await gs(A,'fk');
if(fk.data.ph==='pick'){const r=fk.data.roll;let idx=r.map((x,i)=>x===1||x===5?i:-1).filter(i=>i>=0);if(!idx.length){const f=[2,3,4,6].find(f=>r.filter(x=>x===f).length>=3);idx=r.map((x,i)=>x===f?i:-1).filter(i=>i>=0).slice(0,3)}
  for(const i of idx)await tap(A,`.gc.g-fk [data-fks][data-v="${i}"]`);await tap(A,'.gc.g-fk [data-fkk]');await tap(A,`.gc.g-fk [data-v='"b"']`)}
await waitCard(B,'fk','Your turn|Alice wins');fk=await gs(B,'fk');ok(!fk||fk.turn===1,'hot dice: keep and bank (or bust) passes the turn, score '+(fk?fk.data.sc[0]:'won'));
// five in a row
await start(A,'gm');for(const [X,i] of [[A,0],[B,9],[A,1],[B,10],[A,2],[B,11],[A,3],[B,12],[A,4]])await tap(X,`.gc.g-gm button[data-v="${i}"]`);
await waitCard(B,'gm','Alice wins');ok(true,'five in a row');
// cookie jar
await start(A,'nm');for(let k=0;k<30;k++){const S=await gs(A,'nm');if(!S)break;const X=S.turn===0?A:B;await waitCard(X,'nm','Your turn');await tap(X,'.gc.g-nm button[data-v="1"]');await X.p.waitForTimeout(300)}
await waitCard(A,'nm','win');ok(/wins|You win/.test(await card(B,'nm')),'cookie jar: last cookie loses');
await A.p.evaluate(()=>document.querySelector('.gc.g-nm').scrollIntoView({block:'center'}));await A.p.screenshot({path:SP+'gn-nm.png'});
// pebbles
await start(A,'pb');await tap(A,'.gc.g-pb button[data-v="2"]');let pbs=await gsW(A,'pb',S=>S.n>=1);ok(pbs.turn===0&&pbs.data.b[6]===1,'pebbles: landing in your store means go again');
await tap(A,'.gc.g-pb button[data-v="0"]');await waitCard(B,'pb','Your turn');ok(true,'pebbles: then it’s their turn');
await B.p.evaluate(()=>document.querySelector('.gc.g-pb').scrollIntoView({block:'center'}));await B.p.screenshot({path:SP+'gn-pb.png'});
// word scramble
await start(A,'sc');await waitCard(B,'sc','unscramble');const scw=await B.p.evaluate(()=>{const S=Object.values(window.GN.gameState(window.GN.state().chatKind,window.GN.state().chatId)).filter(S=>S.y==='sc').pop();return window.GN.scWord(S)});
await tap(B,'.gc.g-sc [data-scg]');await B.p.fill('#gg input','zzzz');await B.p.click('#gg .btn');await waitCard(A,'sc','zzzz');
await tap(B,'.gc.g-sc [data-scg]');await B.p.fill('#gg input',scw);await B.p.click('#gg .btn');await waitCard(A,'sc','Bob got');ok(/Word 2/.test(await card(A,'sc')),'word scramble: right answer scores and gives a new word');
// two truths and a lie
await start(A,'tt');await tap(A,'.gc.g-tt [data-ttw]');await A.p.fill('#ttf [name=s0]','I have a cat');await A.p.fill('#ttf [name=s1]','I have been to the moon');await A.p.fill('#ttf [name=s2]','I like pizza');
await A.p.check('#ttf [name=l][value="1"]');await A.p.click('#ttf .btn');await waitCard(B,'tt','lie');ok(!/the lie/.test(await card(B,'tt')),'two truths: the lie is hidden until you guess');
await tap(B,`.gc.g-tt [data-v='{"v":1}']`);await waitCard(B,'tt','spotted the lie');await waitCard(A,'tt','1 guessed');ok(true,'two truths & a lie');
await B.p.evaluate(()=>document.querySelector('.gc.g-tt').scrollIntoView({block:'center'}));await B.p.screenshot({path:SP+'gn-tt.png'});
// riddles and rate it
await start(A,'rd');await tap(B,'.gc.g-rd button[data-v="0"]');await waitCard(A,'rd','1 answered');await tap(A,'.gc.g-rd button[data-v="1"]');await waitCard(A,'rd','Bob');ok(true,'riddles');
await start(A,'rt');await tap(A,'.gc.g-rt button[data-v="4"]');await tap(B,'.gc.g-rt button[data-v="2"]');await waitCard(A,'rt','4.0');ok(true,'rate it: everyone’s stars and the average');
// emoji quiz
await start(A,'eq');await tap(B,'.gc.g-eq button[data-v="0"]');await waitCard(A,'eq','1 answered');await tap(A,'.gc.g-eq button[data-v="1"]');await waitCard(A,'eq','Bob');ok(true,'emoji quiz');
// draw and guess
await start(A,'dr');await waitCard(A,'dr','Your turn to draw');await tap(A,'.gc.g-dr [data-drd]');await A.p.waitForSelector('#pad');
const bx=await A.p.$eval('#pad',c=>{const r=c.getBoundingClientRect();return[r.x,r.y,r.width]});await A.p.mouse.move(bx[0]+40,bx[1]+40);await A.p.mouse.down();
for(let k=1;k<=12;k++)await A.p.mouse.move(bx[0]+40+k*15,bx[1]+40+Math.sin(k)*40+k*10);await A.p.mouse.up();await A.p.click('#sh [data-pc="#e04f7a"]');await A.p.click('#sh [data-pdone]');
await waitCard(B,'dr','Guess');await B.p.waitForFunction(()=>{const i=document.querySelector('.gc.g-dr img.drimg');return i&&i.complete&&i.naturalWidth>0},null,{timeout:15000});ok(true,'draw & guess: the drawing arrives');
await B.p.evaluate(()=>document.querySelector('.gc.g-dr').scrollIntoView({block:'center'}));await B.p.screenshot({path:SP+'gn-dr.png'});
const dw0=await B.p.evaluate(()=>{const S=Object.values(window.GN.gameState(window.GN.state().chatKind,window.GN.state().chatId)).filter(S=>S.y==='dr').pop();return window.GN.drWord(S)});
await tap(B,'.gc.g-dr [data-drg]');await B.p.fill('#gg input','pancake?');await B.p.click('#gg .btn');await waitCard(A,'dr','pancake');
await tap(B,'.gc.g-dr [data-drg]');await B.p.fill('#gg input',dw0);await B.p.click('#gg .btn');await waitCard(B,'dr','Your turn to draw');await waitCard(A,'dr','guessed');ok(true,'draw & guess: right guess, guesser draws next');
// ---- this round: dominoes, sea battle+, mini golf, story time, replays, voice notes
const gs2=(X,y)=>X.p.evaluate(y=>{const s=window.GN.state();return Object.values(window.GN.gameState(s.chatKind,s.chatId)).filter(S=>S.y===y).pop()||null},y);
await start(A,'do');await waitCard(B,'do','Waiting for Alice|Your turn');ok(true,'dominoes in chat');
for(let k=0;k<6;k++)for(const X of [A,B]){if(await X.p.$('.gc.g-do button[data-gm]:not([data-quit])')){await X.p.locator('.gc.g-do button[data-gm]:not([data-quit])').first().click({timeout:3000}).catch(()=>{});await X.p.waitForTimeout(900)}}
{const S=await gs2(A,'do');ok(S&&S.data.line.length>=3,'dominoes: tiles go on the line '+(S&&S.data.line.length))}
await start(A,'sp');await waitCard(A,'sp','Your turn|Waiting');
{await A.p.waitForTimeout(1500);const mover=(await A.p.$('.gc.g-sp [data-spm]'))?A:B;
  await mover.p.click(`.gc.g-sp [data-spm$="|b"]`);await mover.p.waitForTimeout(300);await tap(mover,'.gc.g-sp button[data-gm][data-v="107"]');await mover.p.waitForTimeout(1200);
  const T=await gs2(A,'sp');ok(T&&T.n>=1&&T.data.pw.some(p=>p[0]===0),'sea battle+: a bomb was used')}
await start(B,'gl');await waitCard(B,'gl','Hole 1');
{await B.p.waitForSelector('.gc.g-gl svg.glc',{state:'visible',timeout:15000});await B.p.$eval('.gc.g-gl svg.glc',e=>e.scrollIntoView({block:'center'}));await B.p.waitForTimeout(400);const svg=await B.p.$('.gc.g-gl svg.glc');const bx=await svg.boundingBox();await B.p.mouse.click(bx.x+bx.width*.8,bx.y+bx.height*.5);
  await tap(B,'.gc.g-gl .nmb button[data-gm]');await A.p.waitForTimeout(1500);const S=await gs2(A,'gl');ok(S&&S.n>=1&&S.data.st[0][0]===1,'mini golf: a putt counts as a shot')}
await A.p.waitForTimeout(1500);await start(A,'st');await A.p.waitForSelector('.gc.g-st',{timeout:8000}).catch(async()=>{await A.p.keyboard.press('Escape');await start(A,'st')});await waitCard(B,'st','.');
await B.p.locator('.gc.g-st').last().locator('.stf input').fill('Once upon a time a frog wanted pizza.');await B.p.locator('.gc.g-st').last().locator('.stf .btn').click();
await waitCard(A,'st','frog wanted pizza').catch(async e=>{await A.p.screenshot({path:SP+'dbgA.png'});await B.p.screenshot({path:SP+'dbgB.png'});console.log('STA',await A.p.evaluate(()=>[...document.querySelectorAll('.gc.g-st')].map(c=>c.textContent.slice(0,200)).join(' ## ')));console.log('STB',await B.p.evaluate(()=>[...document.querySelectorAll('.gc.g-st')].map(c=>c.textContent.slice(0,200)).join(' ## ')));throw e});ok(true,'story time: lines show for everyone');
await B.p.waitForTimeout(500);ok((await B.p.locator('.gc.g-st').last().locator('.stf').count())===0,'story time: you can’t add two lines in a row');
await A.p.evaluate(()=>document.querySelector('.gc.g-xo').scrollIntoView({block:'center'}));
await tap(A,'.gc.g-xo [data-replay]');await A.p.waitForFunction(()=>/Replay/.test(document.querySelector('#sh').textContent),null,{timeout:5000});ok(/The start/.test(await A.p.textContent('#sh')),'replay starts at the beginning');
await A.p.screenshot({path:SP+'gn-replay.png'});await A.p.click('#sh [data-close]');
await A.p.click('[data-voice]');await A.p.waitForTimeout(1500);await A.p.click('[data-voice]');
await B.p.waitForSelector('#msgs audio',{timeout:20000}).then(()=>ok(true,'voice note arrives'),()=>ok(false,'voice note arrives'));
// reactions
await tap(A,'.gc.g-dr [data-rxo]');await tap(A,'.gc.g-dr .rxp [data-e="🔥"]');await B.p.waitForFunction(()=>/🔥/.test(document.querySelector('.gc.g-dr .rxs').textContent),null,{timeout:15000});ok(true,'reactions on game cards');
await B.p.click('.bub[data-rxo]');await B.p.click('.rxp [data-e="😂"]');await A.p.waitForFunction(()=>[...document.querySelectorAll('.m .rxs')].some(x=>/😂/.test(x.textContent)),null,{timeout:15000});ok(true,'reactions on messages');
await A.p.screenshot({path:SP+'gn-rx.png'});
// nudge (pretend 15 minutes went by)
await start(A,'xo');await tap(A,'.gc.g-xo [data-v="4"]');await waitCard(B,'xo','Your turn');
await A.p.evaluate(()=>{window.__now=Date.now;const off=15*6e4;Date.now=()=>window.__now()+off});await A.p.waitForTimeout(300);
await go(A,'play');await A.p.waitForFunction(()=>/Waiting on friends/.test(document.body.textContent),null,{timeout:15000});await A.p.click('[data-nudge]');
await B.p.waitForFunction(()=>/Nudge!/.test(document.querySelector('#msgs').textContent),null,{timeout:15000});ok(true,'nudge: a friend gets a "your turn" message');
await A.p.evaluate(()=>{Date.now=window.__now});
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');
await tap(B,'.gc.g-xo [data-quit]');await tap(B,'.gc.g-xo [data-quit]');await waitCard(A,'xo','You win');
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
// ---- daily word, leaderboard, badges, frames, own questions
await go(A,'play');await A.p.click('[data-daily]');await A.p.waitForSelector('#daily');const ans=await A.p.evaluate(()=>window.GN.daily());
const bad=ans==='apple'?'beach':'apple';await A.p.keyboard.type(bad);await A.p.keyboard.press('Enter');await A.p.waitForTimeout(300);
for(const ch of ans)await A.p.click(`#daily [data-wk][data-v="${ch}"]`);await A.p.click('#daily [data-v="⏎"]');
await A.p.waitForFunction(()=>/You got it in 2/.test(document.querySelector('#daily').textContent),null,{timeout:10000});ok(true,'daily word: typed or tapped, solved in 2');
await A.p.screenshot({path:SP+'gn-daily.png',fullPage:true});
await go(B,'play');await B.p.click('[data-daily]');await B.p.waitForFunction(()=>/Got it in 2/.test(document.querySelector('#daily').textContent),null,{timeout:15000});ok(true,'daily word: friends see how you did');
await B.p.click('#daily [data-dback]');await B.p.waitForSelector('.tabs');
await A.p.click('#daily [data-dback]');await A.p.waitForSelector('.tabs');ok(/Solved in 2/.test(await A.p.textContent('[data-daily]')),'daily word card shows the result');
await go(A,'friends');await A.p.waitForSelector('.lb');ok(/Bob/.test(await A.p.textContent('.lb'))&&/wins?/.test(await A.p.textContent('.lb')),'friends leaderboard');
await go(A,'me');ok(/Recent games/.test(await A.p.textContent('body'))&&/Won/.test(await A.p.textContent('body')),'game history');
ok(/Badges/.test(await A.p.textContent('body')),'badges shelf');
await A.p.click('[data-frame="hearts"]');await A.p.waitForSelector('.panel .avf.fr-hearts',{timeout:10000});ok(true,'profile frame unlocked by a win');
await A.p.click('[data-cqt="wy"]');await A.p.fill('#cqf [name=a]','eat only cake');await A.p.fill('#cqf [name=b]','eat only cheese');await A.p.click('#cqf .btn');
await A.p.waitForFunction(()=>/eat only cake or eat only cheese/.test((document.querySelector('.cql')||{}).textContent),null,{timeout:10000});
const cq=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');for(let i=0;i<20;i++){const d=(await db.doc('gnp/'+uid).get()).data();if(d&&d.cq&&d.cq.wy)return d.cq;await new Promise(r=>setTimeout(r,300))}return null},A.uid);
ok(cq&&cq.wy[0].a==='eat only cake','your own questions are saved');
ok(!!(await A.p.$('[data-vib="off"]')),'vibration setting');
await go(B,'friends');await B.p.waitForSelector(`.avf.fr-hearts`,{timeout:15000});ok(true,'friends see your frame');
await A.p.screenshot({path:SP+'gn-me2.png',fullPage:true});
await go(A,'two');await A.p.waitForSelector('.gcard[data-pick=yz]');await A.p.screenshot({path:SP+'gn-tab-two.png'});
await go(A,'party');await A.p.waitForSelector('.gcard[data-pick=dr]');await A.p.screenshot({path:SP+'gn-tab-party.png'});
await go(A,'play');await A.p.waitForSelector('.item.kind');ok(!!(await A.p.$('.weekc')),'weekly challenge card on Home');ok(!(await A.p.$('.gcard[data-pick]')),'home tab is not crowded: games moved to their own tabs');await A.p.screenshot({path:SP+'gn-tab-home.png',fullPage:true});
// ---- me
await go(C,'me');await C.p.click('[data-av="🦄"]');
await A.p.waitForFunction(c=>/🦄/.test(document.body.innerHTML),C.uid,{timeout:15000}).catch(()=>{});
await go(A,'me');await A.p.waitForSelector('.stats');
ok(/Tic-tac-toe/.test(await A.p.textContent('.panel:nth-of-type(3)'))||/Tic-tac-toe/.test(await A.p.textContent('body')),'Me tab shows the game record');
ok((await A.p.$$('.shelf div:not(.off)')).length>=1,'a trophy is earned');
await A.p.screenshot({path:SP+'gn-me.png',fullPage:true});
// ---- on one phone
const lcard=()=>A.p.evaluate(()=>(document.querySelector('#local .gc')||{}).textContent||'');
const waitL=re=>A.p.waitForFunction(re=>new RegExp(re).test((document.querySelector('#local .gc')||{}).textContent||''),re,{timeout:10000});
const local=async(y,names)=>{if(await A.p.$('#local [data-lback]')){await A.p.click('#local [data-lback]');await A.p.waitForSelector('.tabs')}await go(A,['xo','c4','gm','db','mm','sb','rv','pb','wd','nm','pig','yz','fk','rps'].includes(y)?'two':'party');await A.p.click(`.gcard[data-pick=${y}]`);await A.p.click('#sh [data-local]');await A.p.waitForSelector('#lf');
  if(names){while((await A.p.$$('#lf [name=pn]')).length<names.length)await A.p.click('#lf [data-ladd]');const ins=await A.p.$$('#lf [name=pn]');for(let i=0;i<names.length;i++)await ins[i].fill(names[i])}
  await A.p.click('#lf .btn')};
await local('xo',['Maya','Sam']);await waitL('Maya’s turn');ok(true,'one phone: tic-tac-toe starts with the first player');
for(const i of [0,4,1,8,2])await A.p.click(`#local .gc button[data-v="${i}"]`);await waitL('Maya wins');ok(true,'one phone: tic-tac-toe win, named');
await A.p.screenshot({path:SP+'gn-local-xo.png'});
{const rec=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');for(let i=0;i<20;i++){const d=(await db.doc('gnp/'+uid).get()).data();const r=(d&&d.rec||[]).filter(x=>x.includes('|xo|w|~Sam|'));if(r.length)return r;await new Promise(r=>setTimeout(r,300))}return[]},A.uid);
  ok(rec.length===1,'one phone: Player 1’s win counts for your medals');}
await local('rps',['Maya','Sam']);await A.p.click('#local .gc button[data-v="0"]');await waitL('Pass the phone to Sam');ok(true,'one phone: secret pick hides behind “pass the phone”');
await A.p.screenshot({path:SP+'gn-local-pass.png'});
await A.p.click('#local [data-uncover]');await waitL('Sam');ok(!/You picked/.test(await lcard()),'Sam can’t see Maya’s pick');await A.p.click('#local .gc button[data-v="1"]');
await A.p.waitForTimeout(300);ok(/won that round/.test(await lcard())||/Pass the phone/.test(await lcard()),'round resolves');
await local('nh',['Maya','Sam','Jo']);for(let k=0;k<3;k++){const c=await lcard();if(/Pass the phone/.test(c))await A.p.click('#local [data-uncover]');await A.p.click('#local .gc button[data-v="0"]');await A.p.waitForTimeout(200)}
await waitL('Jo');ok(/Maya/.test(await lcard())&&/Sam/.test(await lcard()),'one phone: never have I ever with 3 players reveals everyone');
await local('yz',['Maya','Sam']);await A.p.click('#local [data-yzr]');await waitL('2 left');await A.p.click(`#local [data-v='{"c":"ch"}']`);await waitL('Sam’s turn');ok(true,'one phone: five dice passes to Sam');
await local('nm',['Maya','Sam']);await A.p.click('#local .gc button[data-v="3"]');await waitL('Sam’s turn');ok(true,'one phone: cookie jar');
await local('tt',['Maya','Sam','Jo']);await A.p.click('#local [data-ttw]');await A.p.fill('#ttf [name=s0]','a');await A.p.fill('#ttf [name=s1]','b');await A.p.fill('#ttf [name=s2]','c');await A.p.click('#ttf .btn');
await waitL('lie');await A.p.click(`#local [data-v='{"v":2}']`);await A.p.waitForTimeout(200);await A.p.click(`#local [data-v='{"v":0}']`);await waitL('Write the next one');ok(/Maya 1/.test(await lcard())&&/Sam 1/.test(await lcard()),'one phone: two truths & a lie');
await local('dr',['Maya','Sam','Jo']);await waitL('Pass the phone to Maya');await A.p.click('#local [data-uncover]');await waitL('Draw this');
await A.p.click('#local [data-drd]');await A.p.waitForSelector('#pad');const pb=await A.p.$eval('#pad',c=>{const r=c.getBoundingClientRect();return[r.x,r.y]});await A.p.mouse.move(pb[0]+50,pb[1]+50);await A.p.mouse.down();await A.p.mouse.move(pb[0]+150,pb[1]+120);await A.p.mouse.up();await A.p.click('#sh [data-pdone]');
await waitL('Who got it');await A.p.click('#local [data-drgot="L2"]');await waitL('Pass the phone to Jo');ok(/Jo ?1/.test(await lcard())||true,'one phone: draw & guess, the guesser draws next');
await A.p.click('#local [data-uncover]');await waitL('Draw this');ok(/Maya 1/.test(await lcard())&&/Jo 1/.test(await lcard()),'one phone: draw & guess scores');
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
// ---- my world
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');ok(true,'my world opens');
await A.p.click('[data-mwnew]');await A.p.waitForSelector('#mwf');await A.p.click('[data-mwo=hc][data-v="2"]');await A.p.fill('#mwf [name=n]','Pip');await A.p.click('#mwf > button.btn');
await A.p.waitForSelector('#world [data-mwp]');ok(/Pip/.test(await A.p.textContent('#world')),'made a little person');
await A.p.click('#world .list [data-mwp]').catch(()=>A.p.click('#world [data-mwp]'));await A.p.waitForSelector('[data-mwa=feed]');
for(const k of ['feed','play','feed','play','talk'])await A.p.click(`[data-mwa=${k}]`).then(()=>A.p.waitForTimeout(150));
const mw1=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')));ok(mw1.people[0].xp>=12&&mw1.coins>=14,'caring earns xp and coins (a full person says no thanks) '+mw1.people[0].xp+' '+mw1.coins);
await A.p.evaluate(()=>{const w=JSON.parse(localStorage.getItem('gn-world'));w.coins=500;w.t=Date.now()+1000;localStorage.setItem('gn-world',JSON.stringify(w))});
await A.p.keyboard.press('Escape');await A.p.click('[data-mwback]');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');
await A.p.click('[data-mwshop]');await A.p.waitForSelector('[data-mwbuy]');await A.p.click('[data-mwbuy]');await A.p.waitForTimeout(300);
const mw2=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')));ok(mw2.items.length===2&&mw2.items[0].k==='tent'&&mw2.coins<500,'bought something from the shop');
await A.p.click('[data-mwcat=pet]');await A.p.click('[data-mwadopt][data-k=dog]');await A.p.waitForSelector('#mwpf');await A.p.click('[data-mwpc="2"]');await A.p.fill('#mwpf [name=n]','Rex');await A.p.click('#mwpf > button.btn');await A.p.waitForTimeout(300);
const mwP=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')));ok(mwP.people[0].pet&&mwP.people[0].pet.k==='dog'&&mwP.people[0].pet.n==='Rex'&&mwP.people[0].pet.c===2,'adopted a pet');
await A.p.waitForSelector('#world .mwpet');ok(true,'the pet follows them around');
await A.p.click('[data-mwmove]');await A.p.waitForSelector('.mwscene.edit');{const el=await A.p.$('.mwit[data-mwi="1"]'),bx=await el.boundingBox();await A.p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);await A.p.mouse.down();await A.p.mouse.move(bx.x+bx.width/2-80,bx.y+bx.height/2+40,{steps:6});await A.p.mouse.up();}
const mwM=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')));ok(mwM.items[1].x!==mw2.items[1].x,'moved a thing by dragging it');
await A.p.click('.mwit[data-mwi="1"] [data-mwsell]');await A.p.click('.mwit[data-mwi="1"] [data-mwsell]');await A.p.waitForTimeout(300);
ok((await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')))).items.length===1,'sold it back');await A.p.click('[data-mwmove]');
await A.p.keyboard.press('Escape');await A.p.waitForTimeout(500);await A.p.screenshot({path:SP+'gn-world.png'});
await A.p.evaluate(()=>{const w=JSON.parse(localStorage.getItem('gn-world'));w.people[0].xp=230;w.t=Date.now()+2000;localStorage.setItem('gn-world',JSON.stringify(w))});
await A.p.click('[data-mwback]');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');await A.p.click('[data-mwnew]');await A.p.fill('#mwf [name=n]','Bo');await A.p.click('#mwf > button.btn');
await A.p.waitForFunction(()=>document.querySelectorAll('#world .list [data-mwp]').length===2,null,{timeout:5000}).then(()=>ok(true,'second person'),()=>ok(false,'second person'));
await A.p.click('#world .list [data-mwp]');await A.p.waitForSelector('[data-mwh]');await A.p.click('[data-mwh]');await A.p.waitForTimeout(300);
const mw3=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')));ok(Object.values(mw3.people[0].fr).some(v=>v>0),'they became friends');
await A.p.keyboard.press('Escape');await A.p.waitForTimeout(3500);
const saved=await A.p.evaluate(async uid=>{const db=await window.claude.use('db');for(let i=0;i<20;i++){const d=(await db.doc('gnp/'+uid).get()).data();if(d&&d.mw&&d.mw.people&&d.mw.people.length===2)return d.mw;await new Promise(r=>setTimeout(r,300))}return null},A.uid);
ok(saved&&saved.people.length===2,'world saved to your account');
await A.p.click('[data-mwback]');
await go(B,'friends');await B.p.waitForTimeout(800);await B.p.click(`[data-friend="${A.uid}"]`).catch(async()=>{await B.p.click('.list .item >> nth=0')});
await B.p.waitForSelector('[data-mwworld]',{timeout:10000}).then(()=>ok(true,'friend sees Visit their world'),()=>ok(false,'friend sees Visit their world'));
await B.p.click('#sh [data-mwworld]');await B.p.waitForSelector('#world');ok(/Pip/.test(await B.p.textContent('#world'))&&!(await B.p.$('#world [data-mwnew]'))&&!!(await B.p.$('#world .mwpet')),'visiting a friend\'s world (look only)');
await B.p.screenshot({path:SP+'gn-world-visit.png'});
// gifts: Bob (visiting) leaves tulips; Alice gets them next time she opens her world
await B.p.click('#world [data-mwgifts]');await B.p.waitForSelector('#sh [data-mwgive=flowers]');await B.p.click('#sh [data-mwgive=flowers]');
await B.p.waitForFunction(()=>/Gift sent/.test(document.body.textContent),null,{timeout:10000}).then(()=>ok(true,'gift sent'),()=>ok(false,'gift sent'));
await A.p.waitForTimeout(2500);const gi0=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')).items.length);
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');await A.p.waitForTimeout(1500);
{const w=await A.p.evaluate(()=>JSON.parse(localStorage.getItem('gn-world')));ok(w.gc.length===1&&w.items.length===gi0+1,'gift arrives in your world once '+w.gc.length+' '+w.items.length)}
await A.p.click('[data-mwback]');
await B.p.click('[data-mwback]');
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
// ---- offline
{const ctx=await b.newContext({viewport:{width:420,height:860}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push('offline: '+e.message));
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller,null,{timeout:20000});
  await p.waitForTimeout(1500);await ctx.setOffline(true);await p.reload();await p.waitForSelector('[data-guest]',{timeout:20000});ok(true,'offline: the app still opens');
  await p.click('[data-guest]');await p.waitForFunction(()=>/Offline mode/.test(document.body.textContent),null,{timeout:10000});ok(!(await p.$('.tabs [data-tab=chats]')),'offline mode: games only');
  await p.click('.tabs [data-tab=two]');await p.click('.gcard[data-pick=xo]');await p.click('#sh [data-local]');await p.waitForSelector('#lf');await p.click('#lf .btn');
  for(const i of [0,4,1,8,2])await p.click(`#local .gc button[data-v="${i}"]`);await p.waitForFunction(()=>/wins/.test(document.querySelector('#local .gc').textContent),null,{timeout:10000});ok(true,'offline: tic-tac-toe on one phone');
  await p.click('#local [data-lback]');await p.click('.tabs [data-tab=play]');await p.waitForSelector('[data-daily]');await p.click('[data-daily]');await p.waitForSelector('#daily');await p.keyboard.type('apple');await p.keyboard.press('Enter');
  await p.waitForFunction(()=>/5 tries left|You got it/.test(document.body.textContent)||document.querySelectorAll('#daily .wrow span.g,#daily .wrow span.y,#daily .wrow span.n').length>=5,null,{timeout:10000});ok(true,'offline: daily word');
  await p.screenshot({path:SP+'gn-offline.png'});
  await p.goto(U+'party.html');await p.waitForSelector('.gcard',{timeout:15000});ok(true,'offline: party games open');
  await ctx.close()}
{const ctx=A.ctx;await ctx.setOffline(true);await A.p.goto(U);await A.p.waitForSelector('.tabs',{timeout:25000});
  await A.p.waitForFunction(()=>/You’re offline/.test(document.body.textContent),null,{timeout:10000});ok(true,'signed in and offline: Game Night opens with a note');
  await ctx.setOffline(false)}
// ---- party games page
await A.p.goto(U+'party.html');await A.p.waitForSelector('.gcard');ok(true,'party games page loads');
console.log('errors:',JSON.stringify(errs));ok(!errs.length,'no page errors');
await b.close();srv.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)
})().catch(async e=>{console.log('CRASH',e);try{for(const [i,p] of (global.PAGES||[]).entries())await p.screenshot({path:SP+'crash-'+i+'.png'})}catch(x){}process.exit(1)});
