import worker from './worker.mjs';
const enc=new TextEncoder();const RSA={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const b64u=b=>Buffer.from(b).toString('base64url');
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
// Google's ID-token signing key (simulated) and the service-account key
const idk=await crypto.subtle.generateKey({...RSA,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
const sak=await crypto.subtle.generateKey({...RSA,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',idk.publicKey)),kid:'k1',alg:'RS256',use:'sig'};
const pem='-----BEGIN PRIVATE KEY-----\n'+Buffer.from(await crypto.subtle.exportKey('pkcs8',sak.privateKey)).toString('base64').match(/.{1,64}/g).join('\n')+'\n-----END PRIVATE KEY-----\n';
const SA={type:'service_account',project_id:'glimpse-test',client_email:'svc@glimpse-test.iam.gserviceaccount.com',private_key:pem};
const now=()=>Math.floor(Date.now()/1000);
async function idToken(sub,{key=idk.privateKey,aud='glimpse-test',exp=now()+3600,kid='k1'}={}){const h=b64u(JSON.stringify({alg:'RS256',kid,typ:'JWT'})),p=b64u(JSON.stringify({sub,aud,iss:'https://securetoken.google.com/'+aud,iat:now(),exp}));
  const sig=await crypto.subtle.sign(RSA,key,enc.encode(h+'.'+p));return h+'.'+p+'.'+b64u(sig)}
// fake Google services
const docs={'people/alice':{fields:{name:{stringValue:'Alice'},following:{arrayValue:{values:[{stringValue:'bob'}]}}}},'people/bob':{fields:{name:{stringValue:'Bob'},priv:{booleanValue:true}}},
 'push/bob':{fields:{tokens:{arrayValue:{values:[{stringValue:'tok-good'},{stringValue:'tok-dead'}]}}}},
 'dms/alice/to/bob':{fields:{m:{arrayValue:{values:[{mapValue:{fields:{id:{stringValue:'m1'},t:{integerValue:String(Date.now()-5000)},text:{stringValue:'hey bob!'}}}}]}}}}};
const sent=[];let patched=null,tokenCalls=0;
globalThis.fetch=async(url,o={})=>{url=String(url);
  if(url.includes('securetoken'))return new Response(JSON.stringify({keys:[jwk]}),{headers:{'cache-control':'max-age=3600'}});
  if(url.startsWith('https://oauth2.googleapis.com/token')){tokenCalls++;const a=new URLSearchParams(o.body).get('assertion').split('.');
    const good=await crypto.subtle.verify(RSA,sak.publicKey,Buffer.from(a[2],'base64url'),enc.encode(a[0]+'.'+a[1]));const c=JSON.parse(Buffer.from(a[1],'base64url'));
    if(!good||c.iss!==SA.client_email||!c.scope.includes('firebase.messaging'))return new Response('no',{status:400});return new Response(JSON.stringify({access_token:'AT',expires_in:3600}))}
  if(url.includes('firestore.googleapis.com')){if(o.headers.Authorization!=='Bearer AT')return new Response('',{status:401});
    const path=decodeURIComponent(url.split('/documents/')[1].split('?')[0]);if(o.method==='PATCH'){patched=JSON.parse(o.body);return new Response('{}')}
    return docs[path]?new Response(JSON.stringify(docs[path])):new Response('{}',{status:404})}
  if(url.includes('fcm.googleapis.com')){const m=JSON.parse(o.body).message;if(m.token==='tok-dead')return new Response('{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}',{status:404});sent.push(m);return new Response('{}')}
  throw new Error('unexpected '+url)};
const env={FIREBASE_SERVICE_ACCOUNT:JSON.stringify(SA)};
const call=(tok,body)=>worker.fetch(new Request('https://w.example/notify',{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(body)}),env);
let r=await worker.fetch(new Request('https://w.example/'),env);ok(r.status===200&&(await r.json()).message.includes('running'),'status page');
r=await call(await idToken('alice'),{type:'dm',to:'bob'});const j=await r.json();
ok(r.status===200&&j.sent===1,'real signed token + real message → 1 sent '+JSON.stringify(j));
ok(sent[0]&&sent[0].data.title==='Alice'&&sent[0].data.body==='hey bob!'&&sent[0].data.link==='chat:alice','notification text comes from the database: '+JSON.stringify(sent[0]&&sent[0].data));
ok(patched&&patched.fields.tokens.arrayValue.values.length===1,'dead phone token cleaned up');
ok(tokenCalls===1,'service-account sign-in worked (signature checked by fake Google)');
r=await call(await idToken('alice'),{type:'follow',to:'bob'});ok(r.status===200&&sent[1].data.body==='Alice wants to follow you','follow request to a private account');
r=await call(await idToken('alice',{key:sak.privateKey}),{type:'dm',to:'bob'});ok(r.status===401,'forged token (wrong key) rejected: '+r.status);
r=await call(await idToken('alice',{aud:'other-project'}),{type:'dm',to:'bob'});ok(r.status===401,'token for another project rejected');
r=await call(await idToken('alice',{exp:now()-10}),{type:'dm',to:'bob'});ok(r.status===401,'expired token rejected');
const t=await idToken('alice');r=await call(t.slice(0,-4)+'AAAA',{type:'dm',to:'bob'});ok(r.status===401,'tampered token rejected');
r=await call(await idToken('bob'),{type:'dm',to:'alice'});ok(r.status===403,'can’t notify about a message you never sent: '+r.status);
r=await call(await idToken('alice'),{type:'like',to:'bob',pid:'p1'});ok(r.status===403,'can’t notify a like that didn’t happen');
r=await call('',{type:'dm',to:'bob'});ok(r.status===401,'no sign-in rejected');
r=await call(await idToken('bob'),{type:'test'});var jj=await r.json();ok(r.status===200&&jj.sent===1&&jj.tokens===2&&jj.fcm.length===1&&/404/.test(jj.fcm[0]),'test notification goes to yourself, reports tokens and Google errors '+JSON.stringify(jj));
ok(sent[sent.length-1].data.body.includes('Test notification'),'test notification text');
r=await call(await idToken('alice'),{type:'test'});jj=await r.json();ok(r.status===200&&jj.sent===0&&jj.tokens===0,'test with no saved phone says 0 tokens '+JSON.stringify(jj));
// calls: ringing notification + relay servers
const ring=(t,st='ring',kind='v')=>({fields:{id:{stringValue:'c1'},st:{stringValue:st},kind:{stringValue:kind},t:{integerValue:String(t)}}});
docs['rtc/bob/from/alice']=ring(Date.now()-3000);
r=await call(await idToken('alice'),{type:'call',to:'bob'});jj=await r.json();
ok(r.status===200&&jj.sent===1&&sent[sent.length-1].data.body==='📹 Incoming video call'&&sent[sent.length-1].data.link==='call:alice'&&sent[sent.length-1].data.tag==='call-alice','ringing someone sends “Incoming video call” '+JSON.stringify(sent[sent.length-1].data));
docs['rtc/bob/from/alice']=ring(Date.now()-3000,'ring','a');r=await call(await idToken('alice'),{type:'call',to:'bob'});ok(r.status===200&&sent[sent.length-1].data.body==='📞 Incoming voice call','voice call notification');
docs['rtc/bob/from/alice']=ring(Date.now()-120000);r=await call(await idToken('alice'),{type:'call',to:'bob'});ok(r.status===403,'old ring can’t be re-sent: '+r.status);
docs['rtc/bob/from/alice']=ring(Date.now()-3000,'end');r=await call(await idToken('alice'),{type:'call',to:'bob'});ok(r.status===403,'ended call can’t ring');
r=await call(await idToken('bob'),{type:'call',to:'alice'});ok(r.status===403,'can’t fake a call you didn’t start');
const turn=(tok,e=env)=>worker.fetch(new Request('https://w.example/turn',{method:'POST',headers:{Authorization:'Bearer '+tok}}),e);
r=await turn(await idToken('alice'));jj=await r.json();ok(r.status===200&&Array.isArray(jj.iceServers)&&jj.iceServers.length===0,'no TURN key → empty relay list');
r=await turn('');ok(r.status===401,'relay list needs sign-in');
const f0=globalThis.fetch;let turnReq=null;
globalThis.fetch=async(url,o={})=>{if(String(url).startsWith('https://rtc.live.cloudflare.com/')){turnReq={url:String(url),o};
  return new Response(JSON.stringify({iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.cloudflare.com:53']},{urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:53?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u1',credential:'p1'}]}),{status:201})}return f0(url,o)};
r=await turn(await idToken('alice'),{...env,TURN_KEY_ID:'kid',TURN_KEY_API_TOKEN:'sek'});jj=await r.json();
ok(turnReq&&turnReq.url.endsWith('/v1/turn/keys/kid/credentials/generate-ice-servers')&&turnReq.o.headers.Authorization==='Bearer sek'&&JSON.parse(turnReq.o.body).ttl===86400,'asks Cloudflare for relay passwords with the key');
ok(jj.iceServers.length===2&&jj.iceServers[1].username==='u1'&&!JSON.stringify(jj).includes(':53'),'relay list returned without port-53 addresses '+JSON.stringify(jj));
globalThis.fetch=f0;
// reports: the owner gets told
docs['admin/owner']={fields:{uid:{stringValue:'bob'}}};docs['reports/rabc123']={fields:{by:{stringValue:'alice'},t:{integerValue:String(Date.now()-2000)}}};
r=await call(await idToken('alice'),{type:'report',rid:'rabc123'});jj=await r.json();ok(r.status===200&&sent[sent.length-1].data.body.includes('New report')&&sent[sent.length-1].data.link==='reports','owner is notified about a new report '+JSON.stringify(jj));
r=await call(await idToken('bob'),{type:'report',rid:'rabc123'});ok(r.status===403,'can’t send a report notification for someone else’s report');
// Game Night chats and groups
{const M=(o)=>({mapValue:{fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))}});
 docs['gnc/alice/to/bob']={fields:{m:{arrayValue:{values:[M({id:'g1',t:Date.now()-3000,n:'🎲 wants to play Tic-tac-toe'})]}}}};
 r=await call(await idToken('alice'),{type:'gn',to:'bob'});ok(r.status===200&&sent[sent.length-1].data.title==='Alice · Game Night'&&sent[sent.length-1].data.body==='🎲 wants to play Tic-tac-toe'&&sent[sent.length-1].data.link==='games:chat:alice','Game Night chat notification '+JSON.stringify(sent[sent.length-1].data));
 r=await call(await idToken('alice'),{type:'gn',to:'cara'});ok(r.status===403,'no Game Night message → nothing sent');
 docs['gnp/alice']={fields:{groups:{mapValue:{fields:{G1:{mapValue:{fields:{name:{stringValue:'Crew'},members:{arrayValue:{values:[{stringValue:'bob'}]}}}}}}}}}};
 docs['gngm/alice~G1/from/alice']={fields:{m:{arrayValue:{values:[M({id:'g2',t:Date.now()-2000,x:'gg!'})]}}}};
 r=await call(await idToken('alice'),{type:'gng',key:'alice~G1'});ok(r.status===200&&sent[sent.length-1].data.body==='Alice: gg!'&&sent[sent.length-1].data.link==='games:group:alice~G1','Game Night group notification');
 r=await call(await idToken('cara'),{type:'gng',key:'alice~G1'}).catch(()=>({status:0}));ok(r.status===403,'not in the group → refused')}
// streak reminders: the hourly cron finds people for whom it's 8 pm and whose streak is about to end
{const at20=Math.floor(Date.now()/864e5)*864e5+20*3600e3+5*60e3,today=Math.floor(at20/864e5);
 const V=v=>Array.isArray(v)?{arrayValue:{values:v.map(V)}}:typeof v==='number'?{integerValue:String(v)}:typeof v==='boolean'?{booleanValue:v}:v&&typeof v==='object'?{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,V(x)]))}}:{stringValue:String(v)};
 const P={alice:{name:'Alice Smith',tz:0,mom:false,streak:{bob:[today-4,today-1],cara:[today-3,today-1]}},bob:{name:'Bob Jones',tz:0,mom:false,streak:{alice:[today-4,today]}},
   cara:{name:'Cara',tz:-60,mom:false,streak:{alice:[today-3,today-1]}},dan:{name:'Dan',tz:0,mom:false,strem:false,streak:{bob:[today-2,today-1]}}};
 P.bob.streak.dan=[today-2,today];
 docs['push/alice']={fields:{tokens:{arrayValue:{values:[{stringValue:'tok-alice'}]}}}};docs['push/dan']={fields:{tokens:{arrayValue:{values:[{stringValue:'tok-dan'}]}}}};
 const f1=globalThis.fetch;let listUrl='';
 globalThis.fetch=async(url,o={})=>{const u=String(url);if(/\/documents\/people\?/.test(u)){listUrl=u;return new Response(JSON.stringify({documents:Object.entries(P).map(([k,v])=>({name:'projects/x/databases/(default)/documents/people/'+k,fields:V(v).mapValue.fields}))}))}return f1(url,o)};
 const before=sent.length;let waits=[];await worker.scheduled({scheduledTime:at20},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);
 const got=sent.slice(before);
 ok(listUrl.includes('mask.fieldPaths=streak')&&listUrl.includes('mask.fieldPaths=tz'),'reads only the fields it needs');
 ok(got.length===1&&got[0].token==='tok-alice','only Alice gets a reminder (Bob already messaged today, Cara’s 8 pm is later, Dan turned them off) '+JSON.stringify(got.map(g=>g.token)));
 ok(got[0]&&got[0].data.body==='⏳ Your streaks with Bob, Cara end tonight! Send a message to keep them going.'&&got[0].data.link==='chats','reminder names the friends '+JSON.stringify(got[0]&&got[0].data));
 P.alice.streak={bob:[today-4,today-1]};const b2=sent.length;waits=[];await worker.scheduled({scheduledTime:at20},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);
 ok(sent[b2]&&sent[b2].data.body==='⏳ Your 🔥4 streak with Bob ends tonight! Send a message to keep it going.'&&sent[b2].data.link==='chat:bob','one streak: says how long and opens that chat '+JSON.stringify(sent[b2]&&sent[b2].data));
 const b3=sent.length;waits=[];await worker.scheduled({scheduledTime:at20+3600e3},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);ok(sent.length===b3,'no reminder at 9 pm');
 P.alice.blocked=['bob'];const b4=sent.length;waits=[];await worker.scheduled({scheduledTime:at20},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);ok(sent.length===b4,'no reminder about someone you blocked');
 for(const k of Object.keys(P))delete P[k];Object.assign(P,{alice:{name:'Alice Smith',tz:0},bob:{name:'Bob Jones',tz:0},dan:{name:'Dan',tz:0}});
 // weekly recap: Sunday 6 pm local
 {let sun=Math.floor(Date.now()/864e5)*864e5;while(new Date(sun).getUTCDay()!==0)sun+=864e5;const at18=sun+18*3600e3+60e3;
  P.alice.wrec=undefined;P.bob.wrec=false;const b11=sent.length;waits=[];await worker.scheduled({scheduledTime:at18},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);
  const rc=sent.slice(b11).filter(m=>m.data.tag==='recap');ok(rc.length===2&&rc.every(m=>m.data.link==='recap')&&!rc.some(m=>m.token==='tok-good'),'weekly recap goes out on Sunday at 6 pm (and not to people who turned it off) '+JSON.stringify(rc.map(m=>m.token)));
  const b12=sent.length;waits=[];await worker.scheduled({scheduledTime:at18+864e5},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);ok(!sent.slice(b12).some(m=>m.data.tag==='recap'),'no recap on Monday')}
 // Glimpse time: one surprise hour a day (10 am–8 pm local), the same formula as the app
 {const day=Math.floor(Date.now()/864e5)+1,mh=10+((day*2654435761)>>>0)%11,at=day*864e5+mh*3600e3+60e3;
  Object.assign(P,{alice:{name:'Alice Smith',tz:0},bob:{name:'Bob Jones',tz:0,mom:false},dan:{name:'Dan',tz:0}});
  const b14=sent.length;waits=[];await worker.scheduled({scheduledTime:at},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);
  const mo=sent.slice(b14).filter(m=>m.data.tag==='mom');ok(mo.length===2&&mo.every(m=>m.token!=='tok-good')&&mo[0].data.body.startsWith('📸 It’s Glimpse time!'),'Glimpse time reminder goes out at the surprise hour (not to people who turned it off) '+JSON.stringify(mo.map(m=>m.token)));
  ok(mh>=10&&mh<=20,'surprise hour is between 10 am and 8 pm');
  const b15=sent.length;waits=[];await worker.scheduled({scheduledTime:at+3600e3},env,{waitUntil:p=>waits.push(p)});await Promise.all(waits);ok(!sent.slice(b15).some(m=>m.data.tag==='mom'),'only once a day')}
 globalThis.fetch=f1}
// muted chats: no buzz
docs['dms/alice/to/bob'].fields.m.arrayValue.values[0].mapValue.fields.t={integerValue:String(Date.now()-1000)};
docs['rposts/bob/to/bob']={fields:{mu:{arrayValue:{values:[{stringValue:'alice'}]}}}};
{const b5=sent.length;r=await call(await idToken('alice'),{type:'dm',to:'bob'});ok(r.status===200&&sent.length===b5,'muted chat sends no notification');
 docs['rposts/bob/to/bob']={fields:{mu:{arrayValue:{values:[{stringValue:'cara'}]}}}};r=await call(await idToken('alice'),{type:'dm',to:'bob'});ok(r.status===200&&sent.length===b5+1,'muting a different chat doesn’t stop this one')}
// tags and mentions
docs['people/bob'].fields.handle={stringValue:'bob.j'};
docs['people/alice'].fields.posts={arrayValue:{values:[{mapValue:{fields:{id:{stringValue:'p9'},t:{integerValue:String(Date.now()-3000)},cap:{stringValue:'beach day with @Bob.J!'}}}},{mapValue:{fields:{id:{stringValue:'p8'},t:{integerValue:String(Date.now()-3000)},cap:{stringValue:'no tags @bob.jones'}}}}]}};
{const b6=sent.length;r=await call(await idToken('alice'),{type:'tag',to:'bob',pid:'p9'});ok(r.status===200&&sent.length===b6+1&&sent[b6].data.body==='Alice tagged you in a post'&&sent[b6].data.link==='post:alice:p9','tag notification '+JSON.stringify(sent[b6]&&sent[b6].data));
 r=await call(await idToken('alice'),{type:'tag',to:'bob',pid:'p8'});ok(r.status===403,'can’t notify a tag that isn’t in the caption: '+r.status);
 docs['people/alice'].fields.comments={arrayValue:{values:[{mapValue:{fields:{pid:{stringValue:'px'},t:{integerValue:String(Date.now()-2000)},text:{stringValue:'look @bob.j'}}}}]}};
 r=await call(await idToken('alice'),{type:'mention',to:'bob',pid:'px',ow:'cara'});ok(r.status===200&&sent[sent.length-1].data.body==='Alice mentioned you: look @bob.j'&&sent[sent.length-1].data.link==='post:cara:px','mention notification');
 r=await call(await idToken('alice'),{type:'mention',to:'bob',pid:'py',ow:'cara'});ok(r.status===403,'no mention without a comment');
 docs['people/bob'].fields.blocked={arrayValue:{values:[{stringValue:'alice'}]}};r=await call(await idToken('alice'),{type:'tag',to:'bob',pid:'p9'});ok(r.status===403,'no tag notification from someone you blocked')}
// quiet hours: nothing is sent to someone in their quiet hours
{const h=new Date().getUTCHours();delete docs['people/bob'].fields.blocked;docs['rposts/bob/to/bob']={fields:{}};
 docs['dms/alice/to/bob'].fields.m.arrayValue.values[0].mapValue.fields.t={integerValue:String(Date.now()-1000)};
 docs['people/bob'].fields.tz={integerValue:'0'};docs['people/bob'].fields.qh={arrayValue:{values:[{integerValue:String(h)},{integerValue:String((h+2)%24)}]}};
 const b13=sent.length;r=await call(await idToken('alice'),{type:'dm',to:'bob'});ok(r.status===200&&sent.length===b13,'no notification during quiet hours');
 docs['people/bob'].fields.qh={arrayValue:{values:[{integerValue:String((h+1)%24)},{integerValue:String((h+3)%24)}]}};r=await call(await idToken('alice'),{type:'dm',to:'bob'});ok(r.status===200&&sent.length===b13+1,'notifications come through outside quiet hours');
 docs['people/bob'].fields.qh={arrayValue:{values:[{integerValue:String((h+23)%24)},{integerValue:String((h+1)%24)}]}};r=await call(await idToken('bob'),{type:'test'});ok(r.status===200&&sent.length===b13+2,'test notification still works in quiet hours')}
// places map and question box
{const V=v=>Array.isArray(v)?{arrayValue:{values:v.map(V)}}:typeof v==='number'?{integerValue:String(v)}:typeof v==='boolean'?{booleanValue:v}:v&&typeof v==='object'?{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,V(x)]))}}:{stringValue:String(v)};
 delete docs['people/bob'].fields.qh;const T=Date.now()-2000;
 docs['people/alice'].fields.spots=V([{id:'s1',n:'Rosie’s Ice Cream',la:51.5,lo:-0.1,t:T}]);docs['people/alice'].fields.following=V(['bob','cara']);
 docs['people/bob'].fields.following=V(['alice']);
 const b16=sent.length;r=await call(await idToken('alice'),{type:'spot',pid:'s1'});const sp=sent.slice(b16);
 ok(r.status===200&&sp.length===1&&sp[0].data.body==='📍 Alice added Rosie’s Ice Cream to the places map'&&sp[0].data.link==='places:alice|s1','new place tells friends who follow back '+JSON.stringify(sp.map(m=>m.data)));
 r=await call(await idToken('alice'),{type:'spot',pid:'nope'});ok(r.status===403,'no place, no notification');
 docs['people/bob'].fields.spn=V(false);const b17=sent.length;r=await call(await idToken('alice'),{type:'spot',pid:'s1'});ok(sent.length===b17,'place notifications can be turned off');delete docs['people/bob'].fields.spn;
 docs['people/bob'].fields.spw=V(['alice|s1']);const b18=sent.length;r=await call(await idToken('bob'),{type:'spwant',to:'alice',pid:'s1'});ok(r.status===200&&sent[b18]&&sent[b18].data.body==='💛 Bob wants to go to Rosie’s Ice Cream','want-to-go notification');
 r=await call(await idToken('bob'),{type:'spcm',to:'alice',pid:'s1'});ok(r.status===403,'no comment, no notification');
 docs['people/bob'].fields.spcm=V([{id:'c1',k:'alice|s1',x:'the mint one!!',t:T}]);const b19=sent.length;r=await call(await idToken('bob'),{type:'spcm',to:'alice',pid:'s1'});ok(r.status===200&&sent[b19]&&sent[b19].data.body==='💬 Bob on Rosie’s Ice Cream: the mint one!!','place comment notification');
 docs['people/bob'].fields.qb=V([{id:'q1',to:'alice',x:'fav song?',t:T}]);const b20=sent.length;r=await call(await idToken('bob'),{type:'qb',to:'alice',pid:'q1'});ok(r.status===200&&sent[b20]&&sent[b20].data.body==='📮 Bob sent you a question'&&sent[b20].data.link==='qbox','question box notification');
 r=await call(await idToken('bob'),{type:'qb',to:'cara',pid:'q1'});ok(r.status===403,'question must be to that person')}
// channels: a new video tells subscribers
{const V=v=>Array.isArray(v)?{arrayValue:{values:v.map(V)}}:typeof v==='number'?{integerValue:String(v)}:typeof v==='boolean'?{booleanValue:v}:v&&typeof v==='object'?{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,V(x)]))}}:{stringValue:String(v)};
 const P2={alice:{name:'Alice'},bob:{name:'Bob',subs:['alice']},cara:{name:'Cara'},dan:{name:'Dan',subs:['alice'],blocked:['alice']}};
 docs['people/alice'].fields.posts=V([{id:'v1',img:'/_blob/a',vid:'/_blob/b',cap:'My dance video\nmore words',t:Date.now()-2000},{id:'p0',img:'/_blob/c',cap:'photo',t:Date.now()-2000}]);
 const f1=globalThis.fetch;globalThis.fetch=async(url,o={})=>{const u=String(url);if(/\/documents\/people\?/.test(u))return new Response(JSON.stringify({documents:Object.entries(P2).map(([k,v])=>({name:'projects/x/databases/(default)/documents/people/'+k,fields:V(v).mapValue.fields}))}));return f1(url,o)};
 const b21=sent.length;r=await call(await idToken('alice'),{type:'vid',pid:'v1'});const vs=sent.slice(b21);
 ok(r.status===200&&vs.length===1&&vs[0].token==='tok-good'&&vs[0].data.body==='📺 Alice posted: My dance video'&&vs[0].data.link==='watch:alice|v1','new video tells subscribers (not people who blocked you) '+JSON.stringify(vs.map(m=>[m.token,m.data.body])));
 r=await call(await idToken('alice'),{type:'vid',pid:'p0'});ok(r.status===403,'only videos notify subscribers');
 globalThis.fetch=f1}
console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)
