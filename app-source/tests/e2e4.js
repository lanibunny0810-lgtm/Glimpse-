// Notifications end-to-end (emulators + worker in emulator mode + fake FCM)
const fs=require('fs'),http=require('http');
let s=fs.readFileSync(__dirname+'/e2e.js','utf8');
s=s.replace('window.GLIMPSE_EMULATOR=true;','window.GLIMPSE_EMULATOR=true;window.GLIMPSE_PUSH_URL="http://localhost:5070";');
s=s.replace("chromium.launch({","chromium.launch({channel:'chromium',");
s=s.replace("permissions:['camera','microphone']","permissions:['camera','microphone','notifications']");
const head=s.slice(0,s.indexOf("const A=await person('Alice'"));
const body=`
const FCM=[];
http.createServer((q,r)=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>{FCM.push(JSON.parse(b).message);r.end('{}')})}).listen(5071);
const worker=(await import(__dirname+'/wk/worker.mjs')).default;
const wenv={EMULATOR:'1',FIRESTORE_URL:'http://127.0.0.1:8080',FCM_URL:'http://127.0.0.1:5071',FIREBASE_SERVICE_ACCOUNT:JSON.stringify({project_id:'demo-glimpse',private_key:'test',client_email:'test@example.com'})};
http.createServer(async(q,r)=>{let b='';q.on('data',c=>b+=c);q.on('end',async()=>{const hd={};for(const k of ['authorization','content-type'])if(q.headers[k])hd[k]=q.headers[k];const req=new Request('http://localhost:5070'+q.url,{method:q.method,headers:hd,body:['GET','HEAD','OPTIONS'].includes(q.method)?undefined:b});
  let res;try{res=await worker.fetch(req,wenv)}catch(e){console.log('WORKER ERR',e.message);r.writeHead(500);return r.end()}const h={};res.headers.forEach((v,k)=>h[k]=v);r.writeHead(res.status,h);r.end(Buffer.from(await res.arrayBuffer()))})}).listen(5070);
const waitFCM=async(f,ms=15000)=>{const t0=Date.now();while(Date.now()-t0<ms){const m=FCM.find(f);if(m)return m;await new Promise(r=>setTimeout(r,200))}return null};
const A=await person('Alice','alice@example.com'),B=await person('Bob','bob@example.com');
// Bob turns on notifications
await B.p.waitForSelector('#pushon',{timeout:15000});ok(true,'feed shows the “turn on notifications” nudge');
await B.p.click('#pushon');await B.p.waitForFunction(()=>/Notifications are on/.test(document.querySelector('#toast').textContent),null,{timeout:15000}).catch(()=>{});
ok(/Notifications are on/.test(await B.p.textContent('#toast')),'Bob turned notifications on');
await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('#pushoff');ok(true,'profile shows notifications are on');
await B.p.click('#pushtest');await B.p.waitForSelector('.ptest',{timeout:20000});const pt=await B.p.textContent('.ptest');ok(/Sent!/.test(pt),'test button says it was sent: '+pt.slice(0,80));
let tm=await waitFCM(x=>/Test notification/.test(x.data.body));ok(tm&&tm.token==='test-token-'+B.uid,'test notification went to Bob’s own phone');
await B.p.screenshot({path:(__dirname+'/shots/ptest.png')});
// Bob posts a photo
await B.p.click('.tabs [data-go=create]');await B.p.click('[data-scene=sunset]');await B.p.waitForSelector('#big');await B.p.click('#share');await B.p.waitForSelector('.post',{timeout:15000});
// Alice follows, likes, comments, messages
await A.p.click('.tabs [data-go=friends]');await A.p.waitForSelector('[data-follow="'+B.uid+'"]',{timeout:15000});await A.p.click('[data-follow="'+B.uid+'"]');
let m=await waitFCM(x=>/started following you/.test(x.data.body));ok(m&&m.token==='test-token-'+B.uid&&m.data.body==='Alice started following you','follow notification: '+(m&&m.data.body));
await A.p.click('.tabs [data-go=feed]');await A.p.waitForSelector('.post .like',{timeout:15000});await A.p.click('.post .like');
m=await waitFCM(x=>/liked your post/.test(x.data.body));ok(!!m,'like notification: '+(m&&m.data.body));
await A.p.click('.post .cbtn');await A.p.fill('.post .cform input','so pretty!');await A.p.press('.post .cform input','Enter');
m=await waitFCM(x=>/commented/.test(x.data.body));ok(m&&m.data.body==='Alice commented: so pretty!','comment notification: '+(m&&m.data.body));
await A.p.click('.post .who');await A.p.waitForSelector('[data-chat="'+B.uid+'"]',{timeout:15000}).catch(()=>{});
if(await A.p.$('[data-chat="'+B.uid+'"]')){await A.p.click('[data-chat="'+B.uid+'"]');await A.p.waitForSelector('#cf input');await A.p.fill('#cf input','are you free later?');await A.p.press('#cf input','Enter');
  m=await waitFCM(x=>x.data.link==='chat:'+A.uid);ok(m&&m.data.title==='Alice'&&m.data.body==='are you free later?','message notification: '+(m&&m.data.title+' / '+m.data.body));}
else ok(false,'message button not shown');
// group message (set up directly)
const key=A.uid+'~g1';
await A.p.evaluate(async([a,b,key])=>{const db=await window.claude.use('db');const d=(await db.doc('people/'+a).get()).data();d.groups={g1:{name:'Besties',members:[b],t:Date.now()}};await db.doc('people/'+a).set(d);
  await db.doc('gmsg/'+a+'/g/'+key).set({m:[{id:'m1',t:Date.now(),text:'movie night?'}]});GlimpseFB.notify({type:'group',key})},[A.uid,B.uid,key]);
m=await waitFCM(x=>x.data.link==='group:'+key);ok(m&&m.data.title==='Besties'&&m.data.body==='Alice: movie night?','group notification: '+(m&&m.data.title+' / '+m.data.body));
// the phone shows it (service worker push handler)
const sw=B.ctx.serviceWorkers()[0];
const shown=await sw.evaluate(async()=>{try{self.dispatchEvent(new PushEvent('push',{data:JSON.stringify({data:{title:'Alice',body:'are you free later?',link:'chat:x',tag:'dm-x'}})}))}catch(e){}
  await new Promise(r=>setTimeout(r,800));const ns=await self.registration.getNotifications();return ns.map(n=>n.title+' | '+n.body)});
ok(shown.includes('Alice | are you free later?'),'service worker shows the notification: '+JSON.stringify(shown));
// tapping a notification opens the right chat
await B.p.goto('http://localhost:5050/?open='+encodeURIComponent('chat:'+A.uid));await B.p.waitForSelector('#msgs',{timeout:20000});
ok((await B.p.$eval('#msgs',x=>x.dataset.with))===A.uid,'opening from a notification goes straight to the chat');
// a stranger can't fake notifications
const C=await person('Carol','carol@example.com');const before=FCM.length;
const st=await C.p.evaluate(async b=>{const tok=await (await import('data:text/javascript,export default 1')).default;return 0},B.uid).catch(()=>0);
const fake=await C.p.evaluate(async b=>{const u=await window.claude.use('user');const r=await fetch('http://localhost:5070/notify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'dm',to:b})});return r.status},B.uid);
ok(fake===401,'no sign-in → rejected ('+fake+')');
C.p.evaluate(b=>GlimpseFB.notify({type:'dm',to:b}),B.uid);C.p.evaluate(b=>GlimpseFB.notify({type:'like',to:b,pid:'nope'}),B.uid);await C.p.waitForTimeout(4000);
ok(FCM.length===before,'signed-in stranger can’t send fake message/like notifications');
// turning off stops notifications
await B.p.goto('http://localhost:5050/');await B.p.waitForSelector('.tabs:not([hidden])',{timeout:20000});await B.p.click('.tabs [data-go=me]');await B.p.waitForSelector('#pushoff');await B.p.click('#pushoff');await B.p.waitForTimeout(1500);
const n0=FCM.length;await A.p.fill('#cf input','hello again');await A.p.press('#cf input','Enter');await A.p.waitForTimeout(5000);
ok(FCM.length===n0,'after turning off, no more notifications');
// push settings are private
const peek=await C.p.evaluate(async b=>{const db=await window.claude.use('db');try{await db.doc('push/'+b).get();return'READ'}catch(e){return e.code}},B.uid);
ok(peek==='permission_denied','others can’t read your notification settings ('+peek+')');
await B.p.screenshot({path:SP+'n1.png',fullPage:true});
log('errors:',JSON.stringify(errs,null,1));log(fails?fails+' FAILED':'ALL PASSED');
await b.close();process.exit(fails?1:0)})().catch(async e=>{console.log('CRASH',e.message.split('\\n')[0]);console.log(JSON.stringify(global.ERRS));try{console.log('STATE',await global.PAGES[1].evaluate(async()=>[await GlimpseFB.pushState(),GlimpseFB.pushConfigured,document.querySelector('#main').innerText.slice(0,200)]))}catch(x){console.log(x.message)}process.exit(1)});
`;
fs.writeFileSync(__dirname+'/e2e4run.js',head+body);require(__dirname+'/e2e4run.js');
