const APP="anime-app-v2",IMG="anime-covers-v1";
const IMG_EXT=/\.(jpe?g|png|webp|gif|avif)(\?|$)/i;
const isCoverImg=r=>{
  if(r.method!=="GET")return false;
  let u;try{u=new URL(r.url)}catch(e){return false}
  return u.origin!==location.origin&&IMG_EXT.test(u.pathname);
};
let putCount=0;
const cacheImg=(c,r)=>{
  c.put(r.request,r.clone()).then(()=>{
    if(++putCount%30!==0)return;
    c.keys().then(ks=>{for(const k of ks.slice(0,Math.max(0,ks.length-1000)))c.delete(k)});
  }).catch(()=>{});
};
const APP_URLS=()=>[
  new URL("./",self.registration.scope).href,
  new URL("index.html",self.registration.scope).href,
  new URL("manifest.webmanifest",self.registration.scope).href,
  new URL("sw.js",self.registration.scope).href,
  new URL("icon-192.png",self.registration.scope).href,
  "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"
];
self.addEventListener("install",e=>{
  e.waitUntil(caches.open(APP).then(c=>Promise.all(APP_URLS().map(u=>c.add(u).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>e.waitUntil(
  caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==APP&&k!==IMG).map(k=>caches.delete(k)))).then(()=>clients.claim())
));
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  if(isCoverImg(r)){
    e.respondWith(
      caches.open(IMG).then(c=>c.match(r).then(hit=>{
        if(hit)return hit;
        return fetch(r).then(res=>{
          if(res&&(res.ok||res.type==="opaque"))cacheImg(c,res);
          return res;
        }).catch(()=>c.match(r).then(x=>x||Response.error()));
      }))
    );
    return;
  }
  let u;try{u=new URL(r.url)}catch(e){return}
  const isApp=r.mode==="navigate"||u.origin===location.origin||u.href.startsWith("https://cdnjs.cloudflare.com/ajax/libs/jszip/");
  if(!isApp)return;
  e.respondWith(
    caches.open(APP).then(c=>c.match(r).then(hit=>{
      const net=fetch(r).then(res=>{
        if(res&&res.ok){const copy=res.clone();c.put(new Request(r.url),copy).catch(()=>{})}
        return res;
      }).catch(()=>hit||Response.error());
      return hit||net;
    }))
  );
});
