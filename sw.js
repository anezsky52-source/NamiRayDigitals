const CACHE_NAME='namiraydigitals-studio-v1';
const BASE='/NamiRayDigitals/';
const APP_SHELL=[
  BASE+'workspace.html',
  BASE+'manifest.webmanifest',
  BASE+'assets/nrd-app-icon.svg',
  BASE+'assets/minami-character.webp',
  BASE+'assets/japan-sakura-night.svg'
];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('namiraydigitals-studio-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin)return;
  if(url.pathname.includes('/api/'))return;
  if(req.mode==='navigate'){
    event.respondWith(fetch(req).then(response=>{
      if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(req,copy));}
      return response;
    }).catch(async()=>{
      const cached=await caches.match(req);
      return cached||caches.match(BASE+'workspace.html');
    }));
    return;
  }
  event.respondWith(caches.match(req).then(cached=>{
    const network=fetch(req).then(response=>{
      if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(req,response.clone()));
      return response;
    }).catch(()=>cached);
    return cached||network;
  }));
});