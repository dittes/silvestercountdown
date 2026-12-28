const C='silvester-01a19c1c',CORE=["./","silvestercountdown","silvesterparty","silvestersprueche","silvesterbraeuche","silvester-feuerwerk","neujahrsvorsaetze","silvesterreisen","silvesterurlaub","impressum","style.css?v=f34de177","app.js?v=53b00fb4","seiten.js?v=bc6e4a4d","icon.svg","icon-192.png","manifest.webmanifest"];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('silvester-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
if(r.mode==='navigate'){e.respondWith((async()=>{const hit=await caches.match(u.origin+u.pathname);
const net=fetch(r);net.catch(()=>{});
try{return hit?await Promise.race([net,new Promise((_,j)=>setTimeout(j,2500))]):await net}catch{return hit||await caches.match('./')||Response.error()}})());return}
e.respondWith(caches.match(r).then(h=>h||fetch(r)))});
