const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=require('path').join(__dirname,'..'),SP=(__dirname+'/shots/');
const TYPES={'.html':'text/html','.js':'text/javascript','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.endsWith('/'))u+='index.html';
  if(u==='/config.js'){r.writeHead(200,{'Content-Type':'text/javascript'});return r.end(`window.GLIMPSE_FIREBASE={apiKey:"demo-key",authDomain:"demo-glimpse.firebaseapp.com",projectId:"demo-glimpse",appId:"1:1:web:1"};window.GLIMPSE_EMULATOR=true;`)}
  const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf')}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(5050);
const log=(...a)=>console.log(...a);let fails=0;const ok=(c,m)=>{log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const errs=[];global.ERRS=errs;global.PAGES=[];
async function person(name,email){const ctx=await b.newContext({viewport:{width:420,height:900},permissions:['camera','microphone']});const p=await ctx.newPage();PAGES.push(p);
  p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('console',m=>{if(/^DBG/.test(m.text()))console.log(name,m.text())});p.on('console',m=>{if(m.type()==='error'&&!/404|favicon|ERR_|Failed to load resource/.test(m.text()))errs.push(name+' console: '+m.text())});
  await p.goto('http://localhost:5050/');await p.waitForSelector('#auf',{timeout:20000});
  await p.fill('#auf [name=name]',name);await p.fill('#auf [name=email]',email);await p.fill('#auf [name=pw]','sunshine123');await p.click('#auf .btn');
  await p.waitForSelector('#jf',{timeout:20000});await p.click('#jf .btn');await p.waitForSelector('.tabs:not([hidden])',{timeout:20000});
  const uid=await p.evaluate(async()=>(await window.claude.use('user')).id());return{p,ctx,uid}}

const api=(m,u,body)=>fetch('http://127.0.0.1:'+u,{method:m,headers:{'Authorization':'Bearer owner','Content-Type':'application/json'},body:body&&JSON.stringify(body)}).then(r=>r.json());
const run=(P,f,arg)=>P.p.evaluate(async([fs,arg])=>{const db=await window.claude.use('db');const fn=eval(fs);try{return await fn(db,arg)}catch(e){return e.code||String(e)}},[f.toString(),arg]);
const A=await person('Alice','alice@example.com'),B=await person('Bob','bob@example.com'),C=await person('Carol','carol@example.com');
const key=A.uid+'~g1';
// Alice makes a group with Bob (using the app's own save so her profile stays intact)
await run(A,async(db,[a,b,key])=>{const s=await db.doc('people/'+a).get();const d=s.data();d.groups={g1:{name:'Besties',members:[b],t:Date.now()}};await db.doc('people/'+a).set(d);await db.doc('gmsg/'+a+'/g/'+key).set({m:[{id:'m1',t:1,text:'hi group'}]});return 'ok'},[A.uid,B.uid,key]);
await run(B,async(db,[b,key])=>{await db.doc('gmsg/'+b+'/g/'+key).set({m:[{id:'m2',t:2,text:'hey!'}]});return 'ok'},[B.uid,key]);
ok((await run(B,async(db,[a,key])=>(await db.doc('gmsg/'+a+'/g/'+key).get()).data().m[0].text,[A.uid,key]))==='hi group','group member reads the group');
ok((await run(A,async(db,[b,key])=>(await db.doc('gmsg/'+b+'/g/'+key).get()).data().m[0].text,[B.uid,key]))==='hey!','group owner reads members’ messages');
ok((await run(C,async(db,[a,key])=>(await db.doc('gmsg/'+a+'/g/'+key).get()).data(),[A.uid,key]))==='permission_denied','non-member blocked from the group');
ok((await run(C,async(db,[b,key])=>(await db.doc('gmsg/'+b+'/g/'+key).get()).data(),[B.uid,key]))==='permission_denied','non-member blocked from members’ group messages');
// Friends-only mode: only Alice and Bob on the list
await api('PATCH','8080/v1/projects/demo-glimpse/databases/(default)/documents/config/access',{fields:{emails:{arrayValue:{values:[{stringValue:'alice@example.com'},{stringValue:'bob@example.com'}]}}}});
await C.p.reload();await C.p.waitForSelector('#recheck',{timeout:20000});ok((await C.p.textContent('#main')).includes('Check your email'),'friends-only: unverified sign-up asked to check email');
await A.p.reload();await A.p.waitForSelector('#recheck',{timeout:20000});
// verify Alice's and Carol's emails in the auth emulator
const users=(await api('POST','9099/identitytoolkit.googleapis.com/v1/projects/demo-glimpse/accounts:query',{})).userInfo||[];
for(const u of users)if(/alice|carol/.test(u.email))await api('POST','9099/identitytoolkit.googleapis.com/v1/projects/demo-glimpse/accounts:update',{localId:u.localId,emailVerified:true});
await A.p.click('#recheck');await A.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});ok(true,'friends-only: verified friend on the list gets in');
await C.p.click('#recheck');await C.p.waitForSelector('#recheck',{timeout:20000});ok((await C.p.textContent('#main')).includes('friends-only'),'friends-only: verified stranger not on the list is kept out');
await C.p.screenshot({path:SP+'sa9.png'});
log('errors:',JSON.stringify(errs,null,1));log(fails?fails+' FAILED':'ALL PASSED');
await b.close();srv.close();process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e.message.split('\n')[0]);process.exit(1)});
