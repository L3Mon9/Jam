/* Only cache JAM's app shell. Lessons/media remain in IndexedDB, and pairing
   keys, laptop API responses, setup pages, and external requests are not cached. */
const CACHE='jam-offline-shell-v4';
const FILES=['./','./index.html','./styles.css','./rainbow.css','./offline.css','./app.js','./data.js','./decorations.js','./laptop-storage.js','./offline.js','./media-store.js','./manifest.webmanifest','./jam-icon.svg'];
const SHELL=new Set(FILES.map(file=>new URL(file,self.registration.scope).pathname));
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('jam-offline-shell-')&&name!==CACHE)await caches.delete(name);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||!SHELL.has(url.pathname))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3500);
  try{const response=await fetch(request,{signal:controller.signal});if(response.ok&&response.type!=='opaque'){await cache.put(url.pathname,response.clone());return response}const fallback=await cache.match(url.pathname);return fallback||response}
  catch{const fallback=await cache.match(url.pathname)||(request.mode==='navigate'?await cache.match(new URL('./index.html',self.registration.scope).pathname):null);return fallback||new Response('Open JAM once while online to prepare offline access.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
  finally{clearTimeout(timeout)}
 })());
});
