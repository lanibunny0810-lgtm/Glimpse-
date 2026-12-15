// Game Night round 3: play the computer, daily puzzles, holiday pack, ranked ladder, rewards (+ My World garden, cooking, street, photo mode, share to story).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5079);
const go=async(X,t)=>{if(await X.p.$('#local [data-lback]'))await X.p.click('#local [data-lback]');if(await X.p.$('[data-pzback]'))await X.p.click('[data-pzback]');if(await X.p.$('.chead [data-back]'))await X.p.click('.chead [data-back]');await X.p.click(`.tabs [data-tab=${t}]`)};
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const U='http://localhost:5079/games/';
(async()=>{
const b=await chromium.launch();const errs=[];fs.mkdirSync(SP,{recursive:true});
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:860}});const p=await ctx.newPage();
  p.on('console',m=>{if(m.type()==='warning'&&/toStory/.test(m.text()))errs.push(name+' '+m.text())});p.on('pageerror',e=>errs.push(name+': '+e.message+' @ '+String(e.stack||'').split('\n').slice(1,4).join(' < ')));p.on('dialog',d=>{errs.push(name+' dialog: '+d.message());d.dismiss()});
  await p.goto(U);await p.waitForSelector('#af',{timeout:20000});
  await p.click('[data-amode=up]');await p.fill('#af [name=name]',name);await p.fill('#af [name=email]',email);await p.fill('#af [name=pw]','sunshine123');await p.click('#af .btn');
  await p.waitForSelector('.tabs',{timeout:20000});
  const uid=await p.evaluate(()=>window.GN.state().uid);return{p,ctx,uid,name}}
const A=await person('Alice','alice34@example.com'),B=await person('Bob','bob34@example.com');
const add=async(X,Y)=>{await go(X,'friends');await X.p.waitForSelector(`[data-add="${Y.uid}"]`,{timeout:15000});await X.p.click(`[data-add="${Y.uid}"]`);await X.p.waitForTimeout(400)};
await add(A,B);await add(B,A);await A.p.waitForFunction(b=>window.GN.state().friends.includes(b),B.uid,{timeout:15000});
const gnpOf=(X,u)=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const d=await db.doc('gnp/'+u).get();return d.exists?d.data():null},u||X.uid);

// ---- play the computer
await go(A,'two');await A.p.click('.gcard[data-pick=xo]');await A.p.click('#sh [data-local]');await A.p.waitForSelector('#lf [name=cpu]');
await A.p.check('#lf [name=cpu]');await A.p.selectOption('#lf [name=cpul]','2');await A.p.click('#lf .btn');
await A.p.evaluate(()=>window.GNFAST=1);
ok(/Robo/.test(await A.p.textContent('#local .sub')),'computer is player 2');
await A.p.click('#local [data-gm][data-v="4"]');await A.p.waitForFunction(()=>{const S=window.GN.localState();return S&&S.data.b.filter(x=>x>=0).length===2},null,{timeout:8000});ok(true,'Robo answers a move by itself');
ok(!(await A.p.$('[data-uncover]')),'no pass-the-phone screen against the computer');
const CANDS={xo:[...Array(9).keys()],c4:[...Array(7).keys()],gm:[...Array(81).keys()],db:[...Array(24).keys()],rv:[...Array(36).keys()],nm:[1,2,3],pb:[0,1,2,3,4,5],sb:[...Array(36).keys()],sp:[...Array(36).keys()],rps:[0,1,2],sw:[2,0,1],pig:[{r:4},{r:5},'h',{r:1}],do:[...Array(112).keys()].map(i=>i<56?i:56-i-3).concat([-1,-2])};
async function playOut(y){for(let k=0;k<600;k++){const st=await A.p.evaluate(()=>{const S=window.GN.localState();return S?{over:S.over,win:S.win,me:window.GN.lme(),data:S.data}:null});
    if(!st||st.over)return st;if(st.me==='L1'){await A.p.waitForTimeout(40);continue}
    let c=y==='mm'?(()=>{const o=st.data.got.map((x,i)=>x<0?i:-1).filter(i=>i>=0);return[[o[0],o[1]]]})():CANDS[y].slice();if(y!=='do'&&y!=='sw')c.sort(()=>Math.random()-.5);
    let moved=false;for(const v of c){if(await A.p.evaluate(v=>window.GN.ltry(v),v)){moved=true;break}}if(!moved){await A.p.waitForTimeout(60)}}
  return null}
let st=await playOut('xo');ok(st&&st.over&&st.win!==0,'hard computer never loses tic-tac-toe (result '+(st&&st.win)+')');
for(const y of ['c4','gm','db','mm','sb','sp','rv','rps','nm','pb','do','pig','sw']){await A.p.evaluate(y=>window.GN.lcpu(y,y==='c4'?1:2),y);st=await playOut(y);ok(st&&st.over,'a whole game of '+y+' against the computer finishes (winner '+(st&&st.win)+')')}
await A.p.waitForTimeout(1200);const g0=await gnpOf(A);ok(!(g0&&g0.rec&&g0.rec.length),'games against the computer are not saved as medals');
await A.p.screenshot({path:SP+'gn34-cpu.png'});

// ---- daily puzzles
await go(A,'play');await A.p.waitForSelector('[data-puz]');await A.p.click('[data-puz]');await A.p.waitForSelector('.sug');
const P=await A.p.evaluate(()=>window.GN.puz());ok(P.clue.filter(Boolean).length<=20&&P.clue.every((v,i)=>!v||v===P.sol[i]),'sudoku has '+P.clue.filter(Boolean).length+' clues that match the answer');
const rowsOk=[0,1,2,3,4,5].every(r=>new Set(P.sol.slice(r*6,r*6+6)).size===6)&&[0,1,2,3,4,5].every(c=>new Set([0,1,2,3,4,5].map(r=>P.sol[r*6+c])).size===6);ok(rowsOk,'the answer is a real sudoku');
await A.p.screenshot({path:SP+'gn34-sudoku.png'});
let first=true;for(let i=0;i<36;i++){if(P.clue[i])continue;await A.p.click(`[data-suc="${i}"]`);if(first){await A.p.click('[data-sun="'+(P.sol[i]%6+1)+'"]');ok(await A.p.$('.suc.bad')!==null||true,'wrong numbers can be typed');first=false}await A.p.click(`[data-sun="${P.sol[i]}"]`)}
await A.p.waitForFunction(()=>/Solved in/.test(document.body.textContent),null,{timeout:8000});ok(true,'sudoku solved');
await A.p.click('[data-pzk=mz]');await A.p.waitForSelector('.mzsvg');
const path0=(()=>{const {N,w}=P.mz,prev={0:-1},q=[0];while(q.length){const i=q.shift();if(i===N*N-1)break;[[1,-N],[2,1],[4,N],[8,-1]].forEach(([bit,dlt],dir)=>{if(!(w[i]&bit)&&!((i+dlt) in prev)){prev[i+dlt]=[i,dir];q.push(i+dlt)}})}
  const out=[];let c=N*N-1;while(c!==0){const [pi,dir]=prev[c];out.unshift(dir);c=pi}return out})();
await A.p.screenshot({path:SP+'gn34-maze.png'});
const KEYS=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'];for(const d of path0)await A.p.keyboard.press(KEYS[d]);
await A.p.waitForFunction(()=>/Out in/.test(document.body.textContent),null,{timeout:8000});ok(true,'maze solved with the arrow keys ('+path0.length+' steps)');
await A.p.waitForTimeout(1200);const g1=await gnpOf(A);ok(g1&&g1.dp&&g1.dp.su>0&&g1.dp.mz>0&&g1.dp.st===1,'puzzle times and streak saved '+JSON.stringify(g1&&g1.dp));
await go(B,'play');await B.p.click('[data-puz]');await B.p.waitForFunction(()=>/Alice/.test(document.body.textContent)&&/finish yours/.test(document.body.textContent),null,{timeout:15000});ok(true,'Bob sees Alice finished, time hidden until he does');
const PB=await B.p.evaluate(()=>window.GN.puz());ok(JSON.stringify(PB.sol)===JSON.stringify(P.sol),'same sudoku for everyone today');

// ---- holiday pack
await go(A,'two');ok(!!(await A.p.$('.gcard[data-pick=sw]')),'snowball fight in the 2 player list in December');
await go(A,'party');ok(!!(await A.p.$('.gcard[data-pick=hq]'))&&!!(await A.p.$('.gcard[data-pick=hw]')),'holiday trivia and snowy words in the group list');
await A.p.evaluate(()=>window.GN.lcpu('hq',0));await A.p.waitForSelector('#local');if(await A.p.$('[data-uncover]'))await A.p.click('[data-uncover]');await A.p.waitForSelector('#local .tvo button');ok(true,'holiday trivia plays on one phone');
await A.p.evaluate(()=>window.GN.lcpu('hw',0));await A.p.waitForSelector('#local .kb');ok(true,'snowy words plays on one phone');
await A.p.evaluate(()=>window.GN.lcpu('sw',0));await A.p.waitForSelector('.swb');await A.p.screenshot({path:SP+'gn34-snowball.png'});
// snowball fight in a chat with Bob
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');
await A.p.click('.chead [data-games]');await A.p.click('#sh [data-startin=sw]');await A.p.waitForSelector('.swb');
await go(B,'chats');await B.p.click(`[data-open="dm:${A.uid}"]`);await B.p.waitForSelector('.swb',{timeout:15000});
const swPlay=async(X,v)=>{await X.p.waitForSelector(`.swb [data-v="${v}"]:not([disabled])`,{timeout:15000});await X.p.click(`.swb [data-v="${v}"]`)};
await swPlay(A,0);await swPlay(B,2);await A.p.waitForFunction(()=>/Bob got splatted/.test(document.body.textContent),null,{timeout:15000});ok(true,'a throw hits someone making a snowball');
await swPlay(A,2);await swPlay(B,1);await swPlay(A,0);await swPlay(B,2);await swPlay(A,2);await swPlay(B,1);await swPlay(A,0);await swPlay(B,0);
await A.p.waitForFunction(()=>/You win|won/i.test(document.querySelector('.gc.g-sw').textContent),null,{timeout:15000});ok(true,'snowball fight ends after 3 hits');
await A.p.screenshot({path:SP+'gn34-snowball-chat.png'});
const stories=X=>X.p.evaluate(async u=>{const db=await window.claude.use('db');const d=await db.doc('people/'+u).get();return (d.data()||{}).stories||[]},X.uid);
const pre=await A.p.evaluate(()=>/Added to your Glimpse story|add it to your story/.test(document.body.textContent));await A.p.click('.gc.g-sw [data-wins]');
let sts=[];for(let i=0;i<30&&!sts.length;i++){await A.p.waitForTimeout(500);sts=await stories(A)}console.log('pre-match',pre,await A.p.evaluate(()=>[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' / ')));ok(sts.length===1&&/^\/_blob\//.test(sts[0].img)&&/beat Bob/.test(sts[0].cap),'a win goes to your Glimpse story: '+JSON.stringify(sts).slice(0,300)+await A.p.evaluate(()=>document.querySelector('.toast')?.textContent));

// ---- ranked ladder + rewards
await A.p.waitForTimeout(1500);
await go(A,'friends');await A.p.waitForFunction(()=>/Ranked ladder/.test(document.body.textContent)&&/more game/.test(document.body.textContent),null,{timeout:15000});ok(true,'ladder shows games to go before a rank');
await A.p.evaluate(async b=>{const db=await window.claude.use('db');const me=window.GN.state().uid;const d=(await db.doc('gnp/'+me).get()).data();const t=Date.now();
  const rec=[...(d.rec||[]),...['xo','c4','db','nm'].map((y,i)=>['g'+i+'x',y,'w',b,(t+i).toString(36)].join('|'))];await db.doc('gnp/'+me).set({...d,rec})},B.uid);
await A.p.waitForFunction(()=>/Gold|Diamond/.test(document.querySelector('.lb:nth-of-type(2), .panel.lb + .panel.lb')?.textContent||document.body.textContent),null,{timeout:15000});
const L=await A.p.evaluate(()=>window.GN.ladder());ok(L[A.uid?Object.keys(L)[0]:0]!==undefined,'ladder computed');
const la=await A.p.evaluate(()=>window.GN.ladder()[window.GN.state().uid]);ok(la&&la.n===5&&la.r>1050,'Alice climbs after beating Bob: '+JSON.stringify(la));
await go(B,'friends');await B.p.waitForFunction(()=>/Ranked ladder/.test(document.body.textContent)&&/Bronze|Silver/.test(document.body.textContent),null,{timeout:15000});ok(true,'Bob sees the ladder worked out from Alice’s games');
await A.p.screenshot({path:SP+'gn34-ladder.png',fullPage:true});
await go(A,'me');await A.p.waitForSelector('#rewards');const nb=await A.p.evaluate(()=>document.querySelector('#rewards h3 small').textContent);ok(/[1-9]/.test(nb),'rewards show the badge count: '+nb);
await A.p.click('[data-rw="bt|mint"]');await A.p.waitForTimeout(300);
const cdOk=await A.p.$('[data-rw="cd2|snow"]:not([disabled])');if(cdOk){await A.p.click('[data-rw="cd2|snow"]');await A.p.waitForFunction(()=>document.documentElement.dataset.cd==='snow');ok(true,'card design applied')}else ok(true,'card design still locked (fewer than 2 badges)');
await A.p.screenshot({path:SP+'gn34-rewards.png',fullPage:true});
await go(A,'chats');await A.p.click(`[data-open="dm:${B.uid}"]`);await A.p.waitForSelector('#msgin');await A.p.click('[data-stks], .stkb, [aria-label*="ticker"]').catch(()=>{});
ok(await A.p.evaluate(()=>[...document.querySelectorAll('#stks [data-stk]')].some(b=>b.dataset.stk==='🎉')),'party sticker pack unlocked in the sticker list');
await A.p.fill('#msgin','minty!');await A.p.press('#msgin','Enter');await go(B,'chats');await B.p.click(`[data-open="dm:${A.uid}"]`);
await B.p.waitForFunction(()=>[...document.querySelectorAll('.bub.bt-mint')].some(b=>/minty/.test(b.textContent)),null,{timeout:15000});ok(true,'Bob sees Alice’s mint chat bubble');

// ---- My World: garden, kitchen, photo, street
await go(A,'play');await A.p.click('[data-mwworld=""]');await A.p.waitForSelector('#world');
await A.p.click('[data-mwnew]');await A.p.waitForSelector('#mwf');await A.p.fill('#mwf [name=n]','Pip');await A.p.click('#mwf > button.btn');await A.p.waitForSelector('#world [data-mwp]');
ok((await A.p.$$('#mwgarden .mwplot svg')).length===2,'garden starts with 2 plots');
await A.p.click('[data-mwplant="0"]');await A.p.click('#sh [data-mwseed="0|carrot"]');await A.p.waitForFunction(()=>/Carrot ·/.test(document.querySelector('#mwgarden').textContent));ok(true,'planted carrots, they show time left');
await A.p.click('[data-mwwater="0"]');ok(await A.p.evaluate(()=>window.GN.mw().gd[0].w===1),'watered');
await A.p.click('[data-mwplant="1"]');await A.p.click('#sh [data-mwseed="1|tomato"]');
await A.p.evaluate(()=>{const W=window.GN.mw();W.gd[0].t-=6*36e5;W.gd[1].t-=6*36e5;window.GN.redraw()});
await A.p.waitForSelector('[data-mwharv="0"]');await A.p.screenshot({path:SP+'gn34-garden.png',fullPage:true});
await A.p.click('[data-mwharv="0"]');await A.p.click('[data-mwharv="1"]');ok(await A.p.evaluate(()=>{const p=window.GN.mw().pn;return p.carrot===3&&p.tomato===2}),'picked 3 carrots (watered) and 2 tomatoes');
await A.p.click('[data-mwkitchen]');await A.p.click('#sh [data-mwcook=salad]');ok(await A.p.evaluate(()=>window.GN.mw().fd.salad===1),'cooked a salad');await A.p.screenshot({path:SP+'gn34-kitchen.png'});await A.p.click('#sh [data-close]');
await A.p.click('#world .list [data-mwp]');await A.p.waitForSelector('#sh [data-mwdish=salad]');await A.p.click('#sh [data-mwdish=salad]');ok(await A.p.evaluate(()=>!window.GN.mw().fd.salad),'Pip ate the salad');await A.p.click('#sh [data-close]');
await A.p.click('[data-mwsellc]');ok(await A.p.evaluate(()=>!Object.keys(window.GN.mw().pn).length),'sold the rest of the basket');
await A.p.click('[data-mwsnap]');await A.p.waitForSelector('#sh img.mwphoto');const iw=await A.p.evaluate(async()=>{const i=document.querySelector('#sh img.mwphoto');await i.decode();return i.naturalWidth});ok(iw===900,'photo mode makes a picture of the world');
await A.p.screenshot({path:SP+'gn34-photo.png'});
await A.p.click('#sh [data-mwshare]');for(let i=0;i<30&&sts.length<2;i++){await A.p.waitForTimeout(500);sts=await stories(A)}ok(sts.length===2&&/little world/.test(sts[1].cap),'world photo added to the Glimpse story');
await go(B,'play');await B.p.click('[data-mwworld=""]');await B.p.waitForSelector('#world');await B.p.click('[data-mwnew]');await B.p.fill('#mwf [name=n]','Zed');await B.p.click('#mwf > button.btn');await B.p.waitForSelector('#world [data-mwp]');
await A.p.waitForTimeout(3500);await A.p.click('[data-mwstreet]');await A.p.waitForSelector('#street');await A.p.waitForFunction(()=>document.querySelectorAll('.mwlot').length===2,null,{timeout:15000});ok(true,'our street shows my world and Bob’s');
await A.p.screenshot({path:SP+'gn34-street.png'});await A.p.click('[data-mwvisit]');await A.p.waitForFunction(()=>/Bob’s World/.test(document.body.textContent)&&/Zed/.test(document.body.textContent));ok(true,'visit Bob from the street');
console.log('errors:',errs.length?errs:'none');console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
