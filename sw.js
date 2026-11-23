const CACHE="anime-app-v1",IMG="anime-covers-v1";
const IMG_HOSTS=["myanimelist.net","shikimori.io","shikimori.one","shikimori.me","shikimori.org","anilist.co","kitsu.io"];
const IMG_EXT=/\.(jpe?g|png|webp|gif|avif)(\?|$)/i;
const isCoverImg=r=>{
  if(r.method!=="GET")return false;
  let u;try{u=new URL(r.url)}catch(e){return false}
  if(u.origin===location.origin)return false;
  const h=u.hostname;
  return IMG_EXT.test(u.pathname)&&IMG_HOSTS.some(d=>h===d||h.endsWith("."+d));
};
let putCount=0;
const cacheImg=(c,r)=>{
  c.put(r.request,r.clone()).then(()=>{
    if(++putCount%25!==0)return;
    c.keys().then(ks=>{for(const k of ks.slice(0,Math.max(0,ks.length-800)))c.delete(k)});
  }).catch(()=>{});
};
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(clients.claim()));
self.addEventListener("fetch",e=>{
  if(isCoverImg(e.request)){
    e.respondWith(
      caches.open(IMG).then(c=>c.match(e.request).then(hit=>{
        if(hit)return hit;
        return fetch(e.request).then(r=>{
          if(r&&(r.ok||r.type==="opaque"))cacheImg(c,r);
          return r;
        }).catch(()=>caches.match(e.request).then(r=>r||Response.error()));
      }))
    );
    return;
  }
  if(e.request.mode!=="navigate")return;
  e.respondWith(
    fetch(e.request).then(r=>{
      if(r&&r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
      return r;
    }).catch(()=>caches.match(e.request).then(r=>r||Response.error()))
  );
});
