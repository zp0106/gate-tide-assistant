const CACHE='tide-v353-1', ASSETS=['./index.html','./manifest.webmanifest','./icon.svg','./css/app.css','./css/visual-320.css','./css/visual-353.css','./js/tide.js','./js/flood.js','./js/risk.js','./js/storage.js','./js/weather.js','./js/charts.js','./js/water.js','./js/version.js','./js/flood-ui.js','./js/forecast-api.js','./js/risk-ui.js','./js/calendar-ui.js','./js/location-service.js','./js/state.js','./js/weather-service.js','./js/weather-view.js','./js/calendar-view.js','./js/font-size.js','./js/water-unlock.js','./js/home-layout.js','./js/app.js','./js/water-estimate.js','./js/water-image.js','./js/water-ocr.js','./js/water-multi.js','./js/water-multi-image.js','./js/water-pair.js','./js/water-research.js','./js/water-model-crosscheck.js','./js/water-crosscheck.js','./js/water-model-start.js','./js/water-model-close.js','./js/water-model-short.js','./js/water-model-longStart.js','./js/water-model-long.js','./js/water-model-presence.js','./js/water-day-crosscheck-model.js','./js/water-day-crosscheck.js','./js/water-tide-reference.js','./js/water-fusion.js','./js/water-assets.js','./js/water-beta-ui.js','./css/water-beta.css'];
const OCR_CACHE='tide-ocr-r1',OCR_ASSETS=['./vendor/ocr/tesseract.min.js','./vendor/ocr/worker.min.js','./vendor/ocr/tesseract-core-lstm.wasm.js','./vendor/ocr/eng.traineddata.gz'];
const LAZY_ASSETS=ASSETS.filter(x=>/\/water-model-|\/water-day-crosscheck-model\.js$/.test(x));
const SHELL_ASSETS=ASSETS.filter(x=>!LAZY_ASSETS.includes(x));
const lazyPaths=new Set(LAZY_ASSETS);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL_ASSETS.map(x=>new Request(x,{cache:'reload'})))).then(()=>self.skipWaiting())));
// V3.5.2 has exactly the same OCR and model bytes. Reuse only explicitly
// versioned, verified previous assets, not general old application files.
async function migrate(previous,target,assets){
 if(!(await caches.keys()).includes(previous))return;
 const a=await caches.open(previous),b=await caches.open(target);
 for(const asset of assets){try{const key=new URL(asset,self.registration.scope).href;if(await b.match(key))continue;const old=await a.match(key);if(old?.ok)await b.put(key,old)}catch{/* cache failure must not block application update */}}
}
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await migrate('tide-v352-1',CACHE,LAZY_ASSETS);
 await migrate('tide-v352-1-ocr',OCR_CACHE,OCR_ASSETS);
 const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('tide-v')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim();
})()));
const pending=new Map();
async function lazyFetch(cache,key,request){
 const c=await caches.open(cache),old=await c.match(key);if(old)return old;
 const pendingKey=cache+':'+key;
 if(!pending.has(pendingKey))pending.set(pendingKey,(async()=>{const r=await fetch(request);if(r.ok)try{await c.put(key,r.clone())}catch{}return r})().finally(()=>pending.delete(pendingKey)));
 return (await pending.get(pendingKey)).clone();
}
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.endsWith('/version.json'))return;
 const ocr=OCR_ASSETS.find(x=>new URL(x,self.registration.scope).pathname===u.pathname);
 if(ocr){e.respondWith(lazyFetch(OCR_CACHE,new URL(ocr,self.registration.scope).href,e.request));return}
 const nav=e.request.mode==='navigate',asset=ASSETS.find(x=>new URL(x,self.registration.scope).pathname===u.pathname);
 if(!nav&&!asset)return;
 if(lazyPaths.has(asset)){e.respondWith(lazyFetch(CACHE,new URL(asset,self.registration.scope).href,e.request));return}
 e.respondWith((async()=>{const c=await caches.open(CACHE),key=new URL(nav?'./index.html':asset,self.registration.scope).href;return await c.match(key)||fetch(e.request)})());
});
