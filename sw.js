const APP="anime-app-v3",IMG="anime-covers-v1";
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
    c.keys().then(ks=>{for(const k of ks.slice(0,Math.max(0,ks.length-1200)))c.delete(k)});
  }).catch(()=>{});
};
const APP_URLS=()=>[
  new URL("./",self.registration.scope).href,
  new URL("index.html",self.registration.scope).href,
  new URL("manifest.webmanifest",self.registration.scope).href,
  new URL("sw.js",self.registration.scope).href,
  new URL("icon-192.png",self.registration.scope).href
];
const appCaches=async()=>(await caches.keys()).filter(k=>k.startsWith("anime-app-"));
const findAppHit=async(r)=>{
  const names=await appCaches();
  for(const n of names){
    const c=await caches.open(n);
    const h=await c.match(r)||await c.match(r,{ignoreSearch:true});
    if(h)return h;
  }
  const fallback=new URL("index.html",self.registration.scope).href;
  for(const n of names){
    const h=await(await caches.open(n)).match(fallback);
    if(h)return h;
  }
  return null;
};
self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(APP);
    for(const u of APP_URLS()){try{await c.add(u)}catch(err){}}
    // Copiar HTML ya cacheado de la versión anterior si la precarga falló
    const prev=await findAppHit(new Request(new URL("index.html",self.registration.scope).href));
    if(prev&&!(await c.match(new URL("index.html",self.registration.scope).href)))await c.put(new URL("index.html",self.registration.scope).href,prev);
    try{await c.add("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js")}catch(err){}
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  // Solo borrar cachés viejas si la nueva tiene de verdad el HTML
  const c=await caches.open(APP);
  const ok=await c.match(new URL("index.html",self.registration.scope).href)||await c.match(new URL("./",self.registration.scope).href);
  if(ok){
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k.startsWith("anime-app-")&&k!==APP).map(k=>caches.delete(k)));
  }
  await clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  if(isCoverImg(r)){
    e.respondWith((async()=>{
      const c=await caches.open(IMG);
      const hit=await c.match(r)||await c.match(r,{ignoreSearch:true});
      if(hit)return hit;
      try{
        const res=await fetch(r);
        if(res&&(res.ok||res.type==="opaque"))cacheImg(c,res);
        return res;
      }catch(err){
        return await c.match(r,{ignoreSearch:true})||Response.error();
      }
    })());
    return;
  }
  let u;try{u=new URL(r.url)}catch(err){return}
  const isApp=r.mode==="navigate"||u.origin===location.origin||u.href.startsWith("https://cdnjs.cloudflare.com/ajax/libs/jszip/");
  if(!isApp)return;
  e.respondWith((async()=>{
    const c=await caches.open(APP);
    const hit=await c.match(r)||await c.match(r,{ignoreSearch:true})||await findAppHit(r);
    if(hit){
      if(r.mode==="navigate"||u.origin===location.origin){
        fetch(r).then(res=>{if(res&&res.ok)c.put(new Request(r.url),res.clone()).catch(()=>{})});
      }
      return hit;
    }
    try{
      const res=await fetch(r);
      if(res&&res.ok)c.put(new Request(r.url),res.clone()).catch(()=>{});
      return res;
    }catch(err){
      return await findAppHit(r)||Response.error();
    }
  })());
});
