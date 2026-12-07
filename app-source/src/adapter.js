// Glimpse <-> Firebase adapter.
// Gives the app the same small interface it used inside Claude (window.claude.use('user'|'db'|'assets')),
// backed by Firebase Auth + Cloud Firestore. Photos, videos and voice notes are stored as chunks in
// Firestore so the free Spark plan is enough (no Cloud Storage / credit card needed).
import {initializeApp} from 'firebase/app';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,GoogleAuthProvider,
  signInWithPopup,signInWithRedirect,getRedirectResult,signOut,initializeAuth,indexedDBLocalPersistence,signInWithCredential,OAuthProvider,updateProfile,sendPasswordResetEmail,sendEmailVerification,connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,memoryLocalCache,doc,collection,setDoc,getDoc,
  onSnapshot,deleteDoc,Bytes,connectFirestoreEmulator,waitForPendingWrites,arrayUnion,arrayRemove} from 'firebase/firestore';
import {getMessaging,getToken,deleteToken,isSupported as messagingSupported} from 'firebase/messaging';

const CFG=window.GLIMPSE_FIREBASE;
const configured=!!(CFG&&CFG.apiKey&&CFG.projectId&&!/PASTE|YOUR_/i.test(CFG.apiKey+CFG.projectId));
const G=window.GlimpseFB={configured,user:null};
// Only set inside the iPhone app (ios-app/native-entry.js puts the native plugins here). On the website it's null,
// and every "if(N)" below is skipped.
const N=window.GlimpseNative||null;
const errCode=e=>{const x=new Error(e&&e.message||'error');x.code=String(e&&e.code||'').replace(/^firestore\//,'').replace(/-/g,'_');return x};

if(configured){
  const app=initializeApp(CFG);
  const auth=N?initializeAuth(app,{persistence:indexedDBLocalPersistence}):getAuth(app); // getAuth can hang inside an app's webview
  let cache;try{cache=persistentLocalCache({tabManager:persistentMultipleTabManager()})}catch(e){cache=memoryLocalCache()}
  const fs=initializeFirestore(app,{localCache:cache,ignoreUndefinedProperties:true});
  if(window.GLIMPSE_EMULATOR){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fs,'127.0.0.1',8080)}

  /* ---- service worker: serves /_blob/<id> media and makes the app installable/offline ---- */
  const swReady=(async()=>{
    if(N||!('serviceWorker' in navigator))return; // an iPhone app can't run the service worker; media is handled further down
    try{await navigator.serviceWorker.register(new URL('sw.js',location.href).href)}catch(e){return}
    if(navigator.serviceWorker.controller)return;
    await new Promise(r=>{navigator.serviceWorker.addEventListener('controllerchange',r,{once:true});setTimeout(r,5000)});
    if(!navigator.serviceWorker.controller&&!sessionStorage.getItem('glimpse-sw-reload')){sessionStorage.setItem('glimpse-sw-reload','1');location.reload();await new Promise(()=>{})}
  })();

  /* ---- auth ---- */
  let firstAuth;const authed=new Promise(r=>firstAuth=r);
  let signedInRes;G.signedIn=new Promise(r=>signedInRes=r);
  if(!N)getRedirectResult(auth).catch(()=>{});
  onAuthStateChanged(auth,u=>{G.user=u;firstAuth(u);if(u)signedInRes(u)});
  G.ready=Promise.all([authed,swReady]).then(()=>G.user);
  const friendly=e=>{const c=String(e&&e.code||'');return c.includes('invalid-credential')||c.includes('wrong-password')||c.includes('user-not-found')?'That email and password don’t match. Try again, or tap “Forgot password”.':
    c.includes('email-already-in-use')?'There’s already an account with that email. Tap “I already have an account”.':c.includes('weak-password')?'Pick a password with at least 6 characters.':
    c.includes('invalid-email')?'That email doesn’t look right.':c.includes('too-many-requests')?'Too many tries. Wait a minute and try again.':c.includes('network')?'No internet connection. Check your Wi-Fi and try again.':
    c.includes('popup-closed')||c.includes('cancelled-popup')||(N&&/cancel|error 1001/i.test(c+' '+(e&&e.message||'')))?'Sign-in was closed before it finished.':c.includes('operation-not-allowed')?'This sign-in method isn’t switched on yet. (Owner: turn it on in Firebase → Authentication → Sign-in method.)':
    N&&c.includes('account-exists')?'There’s already an account with that email. Sign in the way you did before.':
    c.includes('unauthorized-domain')?'This website isn’t on the allowed list yet. (Owner: add it in Firebase → Authentication → Settings → Authorized domains.)':'Something went wrong signing in. Please try again.'};
  G.signIn=async(email,pw)=>{try{await signInWithEmailAndPassword(auth,email,pw)}catch(e){throw new Error(friendly(e))}};
  G.signUp=async(email,pw,name)=>{try{const c=await createUserWithEmailAndPassword(auth,email,pw);if(name)await updateProfile(c.user,{displayName:name}).catch(()=>{});sendEmailVerification(c.user).catch(()=>{})}catch(e){throw new Error(friendly(e))}};
  /* In the iPhone app, Google and Apple sign-in use the phone's own sign-in sheet (popups don't work there);
     the result is then handed to the same Firebase sign-in the website uses. */
  const nativeSignIn=async(ask,cred)=>{try{const r=await ask(),c=r&&r.credential;if(!c||!c.idToken)throw{code:'popup-closed'};await signInWithCredential(auth,cred(c))}catch(e){throw new Error(friendly(e))}};
  G.apple=N?()=>nativeSignIn(()=>N.auth.signInWithApple(),c=>new OAuthProvider('apple.com').credential({idToken:c.idToken,rawNonce:c.nonce})):null;
  G.google=async()=>{if(N)return nativeSignIn(()=>N.auth.signInWithGoogle(),c=>GoogleAuthProvider.credential(c.idToken));const p=new GoogleAuthProvider();try{await signInWithPopup(auth,p)}catch(e){const c=String(e&&e.code||'');if(c.includes('popup-blocked')||c.includes('operation-not-supported'))return signInWithRedirect(auth,p);throw new Error(friendly(e))}};
  G.reset=async email=>{try{await sendPasswordResetEmail(auth,email)}catch(e){throw new Error(friendly(e))}};
  G.verified=()=>!!(auth.currentUser&&auth.currentUser.emailVerified);
  G.email=()=>(auth.currentUser&&auth.currentUser.email)||'';
  G.resend=async()=>{if(auth.currentUser)await sendEmailVerification(auth.currentUser)};
  G.recheck=async()=>{const u=auth.currentUser;if(!u)return false;await u.reload();await u.getIdToken(true);return u.emailVerified};
  G.signOut=async()=>{try{await signOut(auth)}catch(e){}if(N)try{await N.auth.signOut()}catch(e){}try{const ks=await caches.keys();await Promise.all(ks.filter(k=>k.startsWith('glimpse-blobs')).map(k=>caches.delete(k)))}catch(e){}location.reload()};

  /* ---- offline: a write counts as done once it is saved on this device. Firestore keeps it
     (even if the app is closed) and sends it, in order, when the internet comes back. ---- */
  const settle=(p,ms)=>{p.catch(()=>{});return Promise.race([p,new Promise(r=>setTimeout(r,navigator.onLine?ms:250))])};
  G.whenSynced=()=>waitForPendingWrites(fs);
  window.addEventListener('unhandledrejection',e=>{const r=e.reason||{},m=String(r.name||'')+' '+String(r.code||'')+' '+String(r.message||'');if(!navigator.onLine&&/network/i.test(m))e.preventDefault()});
  /* ---- db ---- */
  const snapDoc=s=>({id:s.id,exists:s.exists(),data:()=>s.data()});
  const db={
    doc(path){const r=doc(fs,path);return{
      set:b=>settle(setDoc(r,b).catch(e=>{throw errCode(e)}),15000),
      get:()=>getDoc(r).then(snapDoc,e=>{throw errCode(e)}),
      delete:()=>settle(deleteDoc(r).catch(e=>{throw errCode(e)}),15000),
      merge:b=>settle(setDoc(r,b,{merge:true}).catch(e=>{throw errCode(e)}),15000),
      push:(f,vals)=>settle(setDoc(r,{[f]:arrayUnion(...vals)},{merge:true}).catch(e=>{throw errCode(e)}),15000),
      onSnapshot:(cb,err)=>onSnapshot(r,s=>cb(snapDoc(s)),e=>err&&err(errCode(e)))}},
    collection(path){const r=collection(fs,path);return{
      onSnapshot:(cb,err)=>onSnapshot(r,{includeMetadataChanges:true},q=>cb({docs:q.docs.map(d=>({id:d.id,exists:true,data:()=>d.data()})),metadata:{fromCache:q.metadata.fromCache}}),e=>err&&err(errCode(e)))}}};

  /* ---- assets: blobs stored as ~700 KB chunks in Firestore ---- */
  const CH=700*1024;
  const rid=()=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789',r=new Uint32Array(22);crypto.getRandomValues(r);return[...r].map(n=>a[n%a.length]).join('')};
  async function putCache(id,blob){try{const c=await caches.open('glimpse-blobs');await c.put(new URL('/_blob/'+id,location.origin).href,new Response(blob,{headers:{'Content-Type':blob.type||'application/octet-stream','Content-Length':String(blob.size)}}))}catch(e){}}
  async function pool(items,n,fn){let i=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;await fn(items[k],k)}}))}
  const assets={
    async upload(blob){const u=auth.currentUser;if(!u)throw errCode({code:'unauthenticated'});
      const id=rid(),bytes=new Uint8Array(await blob.arrayBuffer()),n=Math.max(1,Math.ceil(bytes.length/CH)),type=blob.type||'application/octet-stream';
      if(bytes.length>25*1024*1024)throw errCode({code:'invalid-argument'});
      await putCache(id,new Blob([bytes],{type}));if(N)nURL[id]=Promise.resolve(URL.createObjectURL(new Blob([bytes],{type})));
      await settle(setDoc(doc(fs,'blobs',id),{owner:u.uid,type,size:bytes.length,n,t:Date.now()}),20000);
      await pool([...Array(n).keys()],3,i=>settle(setDoc(doc(fs,'blobs',id,'c',String(i)),{owner:u.uid,d:Bytes.fromUint8Array(bytes.subarray(i*CH,(i+1)*CH))}),30000));
      return{id,url:'/_blob/'+id}},
    async delete(id){try{const m=await settle(getDoc(doc(fs,'blobs',id)),8000);if(!m||!m.exists())return;const n=m.data().n||1;
      await pool([...Array(n).keys()],4,i=>settle(deleteDoc(doc(fs,'blobs',id,'c',String(i))),15000));await settle(deleteDoc(doc(fs,'blobs',id)),15000)}catch(e){}
      try{const c=await caches.open('glimpse-blobs');await c.delete(new URL('/_blob/'+id,location.origin).href)}catch(e){}}};
  const pending={},nURL={}; // nURL: iPhone app only, blob id -> promise of a blob: address the page can show
  async function fetchBlob(id){if(pending[id])return pending[id];
    return pending[id]=(async()=>{try{
      const m=await getDoc(doc(fs,'blobs',id));if(!m.exists())throw 0;const {n=1,type}=m.data(),parts=new Array(n);
      await pool([...Array(n).keys()],4,async i=>{const c=await getDoc(doc(fs,'blobs',id,'c',String(i)));if(!c.exists())throw 0;parts[i]=c.data().d.toUint8Array()});
      return new Blob(parts,{type})}finally{setTimeout(()=>delete pending[id],1000)}})()}
  G.fetchBlob=fetchBlob;
  /* ---- iPhone app: show /_blob/<id> media without the service worker ----
     On the website sw.js answers every /_blob/<id> address. An iPhone app can't run it, so here the page itself
     downloads the media (same fetchBlob) and swaps the address on screen for a blob: address. */
  if(N){
    const RX=/\/_blob\/([A-Za-z0-9_\-.~:@+]+)/,ATTRS=['src','poster','style','data-src','data-au'];
    const objURL=id=>nURL[id]||(nURL[id]=authed.then(()=>fetchBlob(id)).then(b=>URL.createObjectURL(b)).catch(e=>{delete nURL[id];throw e}));
    const swap=(el,a)=>{const v=el.getAttribute(a),m=v&&RX.exec(v);if(!m)return;
      objURL(m[1]).then(u=>{if(el.getAttribute(a)===v)el.setAttribute(a,a==='style'?v.replace(m[0],u):u)},()=>{})};
    const SEL=ATTRS.map(a=>'['+a+'*="/_blob/"]').join(',');
    const scan=n=>{if(n.nodeType!==1)return;if(n.matches(SEL))ATTRS.forEach(a=>swap(n,a));n.querySelectorAll(SEL).forEach(el=>ATTRS.forEach(a=>swap(el,a)))};
    new MutationObserver(ms=>{for(const m of ms){if(m.type==='attributes')swap(m.target,m.attributeName);else m.addedNodes.forEach(scan)}})
      .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:ATTRS});
    scan(document.documentElement);
    // play() on something whose media hasn't arrived yet waits for it (voice notes, photo-dump music, videos)
    const play0=HTMLMediaElement.prototype.play,pause0=HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause=function(){this._gp=(this._gp||0)+1;return pause0.call(this)};
    HTMLMediaElement.prototype.play=function(){const el=this,m=RX.exec(el.getAttribute('src')||'');if(!m)return play0.call(el);
      const k=el._gp=(el._gp||0)+1;
      return objURL(m[1]).then(u=>{if(el._gp!==k)return;if(RX.test(el.getAttribute('src')||''))el.src=u;return play0.call(el)})};
    const st=document.createElement('style');st.textContent='img[src*="/_blob/"]{opacity:0}';document.head.appendChild(st); // no "broken picture" flash while loading
  }
  if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',async e=>{const d=e.data;if(!d||d.type!=='glimpse-blob'||!e.ports[0])return;
    try{await authed;const b=await fetchBlob(String(d.id));e.ports[0].postMessage({ok:true,blob:b})}catch(err){e.ports[0].postMessage({ok:false})}});

  /* ---- notifications (Firebase Cloud Messaging + the Glimpse sender worker) ---- */
  const PUSH=String(window.GLIMPSE_PUSH_URL||'').trim().replace(/\/+$/,'');const EMU=!!window.GLIMPSE_EMULATOR;
  const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
  const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const ios=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  G.pushConfigured=!!PUSH;
  const TF=N?'ios':'tokens'; // the iPhone app keeps its codes in their own list in push/{uid}; the worker sends those the iPhone way
  G.pushState=async()=>{if(!PUSH)return'unset';
    if(N){let p;try{p=(await N.messaging.checkPermissions()).receive}catch(e){return'unsupported'}
      return p==='denied'?'denied':p==='granted'&&ls.get('glimpse-push')==='on'&&ls.get('glimpse-push-uid')===(auth.currentUser&&auth.currentUser.uid)?'on':'off'}
    const basic='Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window;
    if(!basic)return ios()&&!standalone()?'install':'unsupported';
    if(!EMU&&!(await messagingSupported().catch(()=>false)))return ios()&&!standalone()?'install':'unsupported';
    if(Notification.permission==='denied')return'denied';
    return Notification.permission==='granted'&&ls.get('glimpse-push')==='on'&&ls.get('glimpse-push-uid')===(auth.currentUser&&auth.currentUser.uid)?'on':'off'};
  async function pushToken(){if(N)return(await N.messaging.getToken()).token;if(EMU)return'test-token-'+auth.currentUser.uid;const reg=await navigator.serviceWorker.ready;
    return getToken(getMessaging(app),{serviceWorkerRegistration:reg,...(CFG.vapidKey?{vapidKey:CFG.vapidKey}:{})})}
  async function saveToken(t){const u=auth.currentUser.uid,old=ls.get('glimpse-push-token');
    await settle(setDoc(doc(fs,'push',u),{[TF]:arrayUnion(t),t:Date.now()},{merge:true}),15000);
    if(old&&old!==t)settle(setDoc(doc(fs,'push',u),{[TF]:arrayRemove(old)},{merge:true}),15000);
    ls.set('glimpse-push-token',t);ls.set('glimpse-push','on');ls.set('glimpse-push-uid',u)}
  G.enablePush=async()=>{if(!auth.currentUser)return'off';const p=N?(await N.messaging.requestPermissions()).receive:await Notification.requestPermission();if(p!=='granted')return p==='denied'?'denied':'off';
    G.pushErr='';let t;
    for(let i=0;i<3&&!t;i++){try{t=await pushToken()}catch(e){console.warn('push',e);G.pushErr='token: '+((e&&(e.code||e.name))||'')+' '+String(e&&e.message||e).slice(0,160);await new Promise(r=>setTimeout(r,1500))}}
    if(!t)return'error';
    try{await saveToken(t);G.pushErr='';return'on'}catch(e){console.warn('push',e);G.pushErr='save: '+((e&&(e.code||e.name))||'')+' '+String(e&&e.message||e).slice(0,160);return'error'}};
  G.disablePush=async()=>{const t=ls.get('glimpse-push-token'),u=auth.currentUser&&auth.currentUser.uid;ls.set('glimpse-push','off');
    if(t&&u)await settle(setDoc(doc(fs,'push',u),{[TF]:arrayRemove(t)},{merge:true}),15000);ls.set('glimpse-push-token',null);
    try{if(N)await N.messaging.deleteToken();else if(!EMU)await deleteToken(getMessaging(app))}catch(e){}};
  G.refreshPush=async()=>{try{if(await G.pushState()==='on'){const t=await pushToken();if(t&&t!==ls.get('glimpse-push-token'))await saveToken(t)}}catch(e){}};
  // tell the sender something happened; queued so it also works after being offline
  let flushing=false;
  const loadQ=()=>{try{return JSON.parse(ls.get('glimpse-notify')||'[]')}catch(e){return[]}},saveQ=q=>ls.set('glimpse-notify',JSON.stringify(q.slice(-50)));
  G.notify=p=>{if(!PUSH||!auth.currentUser)return;const q=loadQ();q.push({u:auth.currentUser.uid,p,t:Date.now()});saveQ(q);setTimeout(flushNotify,50)};
  async function flushNotify(){if(flushing||!PUSH||!navigator.onLine||!auth.currentUser)return;flushing=true;
    try{await waitForPendingWrites(fs);let q=loadQ();
      while(q.length){const it=q[0];
        if(it.u===auth.currentUser.uid&&Date.now()-it.t<24*3600e3){const tok=await auth.currentUser.getIdToken();
          const r=await fetch(PUSH+'/notify',{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify(it.p)});
          if(!r.ok){let e='';try{e=(await r.clone().json()).error||''}catch(x){}ls.set('glimpse-notify-err',JSON.stringify({s:r.status,e:String(e).slice(0,160),type:String(it.p&&it.p.type||''),t:Date.now()}))}
          else ls.set('glimpse-notify-err',null);
          if(r.status>=500)break}
        q=loadQ();q.shift();saveQ(q)}}
    catch(e){}finally{flushing=false}
    if(loadQ().length&&navigator.onLine)setTimeout(flushNotify,30000)}
  window.addEventListener('online',()=>setTimeout(flushNotify,1500));
  /* Relay servers for calls (from the worker, which keeps the Cloudflare TURN key). Cached for 12 hours. */
  G.iceServers=async()=>{const stun=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}];
    try{const c=JSON.parse(ls.get('glimpse-ice')||'null');if(c&&Date.now()-c.t<12*3600e3)return[...stun,...c.s]}catch(e){}
    if(!PUSH||!auth.currentUser)return stun;
    try{const tok=await auth.currentUser.getIdToken();const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),4000);
      const r=await fetch(PUSH+'/turn',{method:'POST',headers:{Authorization:'Bearer '+tok},signal:ctl.signal});clearTimeout(tm);
      const j=await r.json();const s=Array.isArray(j.iceServers)?j.iceServers:[];if(s.length)ls.set('glimpse-ice',JSON.stringify({t:Date.now(),s}));return[...stun,...s]}catch(e){return stun}};
  G.lastNotifyErr=()=>{try{return JSON.parse(ls.get('glimpse-notify-err')||'null')}catch(e){return null}};
  // "Send me a test notification": checks each piece in turn and says which one is broken
  G.testPush=async()=>{if(!PUSH)return{step:'url'};if(!auth.currentUser)return{step:'signin'};
    if(N?(await N.messaging.checkPermissions().catch(()=>({}))).receive!=='granted':Notification.permission!=='granted')return{step:'perm'};
    try{const r=await fetch(PUSH,{cache:'no-store'});const j=await r.json().catch(()=>({}));if(!j.ok)return{step:'secret',msg:j.message||('HTTP '+r.status)}}
    catch(e){return{step:'reach',msg:String(e&&e.message||e).slice(0,160)}}
    try{const t=await pushToken();await saveToken(t);await settle(waitForPendingWrites(fs),15000)}catch(e){return{step:'token',msg:((e&&(e.code||e.name))||'')+' '+String(e&&e.message||e).slice(0,160)}}
    try{const tok=await auth.currentUser.getIdToken();
      const r=await fetch(PUSH+'/notify',{method:'POST',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:JSON.stringify({type:'test'})});
      const j=await r.json().catch(()=>({}));
      if(r.status===400&&/unknown type/.test(j.error||''))return{step:'oldworker'};
      if(!r.ok)return{step:'worker',msg:(j.error||'')+' (HTTP '+r.status+')'};
      return{step:j.sent>0?'sent':'none',sent:j.sent||0,tokens:j.tokens,msg:(j.fcm||[]).join(' | ').slice(0,300)}}
    catch(e){return{step:'reach',msg:String(e&&e.message||e).slice(0,160)}}};
  authed.then(u=>{if(u){setTimeout(flushNotify,3000);setTimeout(()=>G.refreshPush(),4000)}});
  if(N){ // iPhone app: tapping a notification opens the right screen (index.html listens for "glimpse-open")
    N.messaging.addListener('notificationActionPerformed',e=>{const d=(e&&e.notification&&e.notification.data)||{},link=String(d.link||'');
      G.openLater=link;window.dispatchEvent(new CustomEvent('glimpse-open',{detail:link}))});
    N.messaging.addListener('tokenReceived',e=>{const t=e&&e.token;if(t&&t!==ls.get('glimpse-push-token'))G.pushState().then(st=>{if(st==='on')return saveToken(t)}).catch(()=>{})})}
  /* ---- what the app calls ---- */
  const user={id:async()=>auth.currentUser&&auth.currentUser.uid,me:async()=>{const u=auth.currentUser;return u?{name:u.displayName||'',email:u.email||''}:null},can:async()=>true};
  window.claude={use:async n=>n==='user'?user:n==='db'?db:n==='assets'?assets:null};
}else{
  G.ready=Promise.resolve(null);G.signedIn=new Promise(()=>{});
}
