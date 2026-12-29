const C='silvester-ca04dbdc',CORE=["./","wie-viele-tage-bis-silvester","silvester-countdown-whatsapp","silvester-countdown-kalender","neujahr-weltweit","silvester-countdown-uhr","impressum","style.css?v=d729d749","app.js?v=9d5b9a2f","seiten.js?v=bc6e4a4d","icon.svg","icon-192.png","manifest.webmanifest"];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('silvester-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin)return;
if(r.mode==='navigate'){e.respondWith((async()=>{const hit=await caches.match(u.origin+u.pathname);
const net=fetch(r);net.catch(()=>{});
try{return hit?await Promise.race([net,new Promise((_,j)=>setTimeout(j,2500))]):await net}catch{return hit||await caches.match('./')||Response.error()}})());return}
e.respondWith(caches.match(r).then(h=>h||fetch(r)))});
