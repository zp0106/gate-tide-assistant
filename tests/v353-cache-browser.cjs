if(process.env.TIDE_BROWSER_TEST!=='1'||!process.env.WATER_TEST_PNG||!process.env.TIDE_PRIOR_DIR){console.log('SKIP private cache browser');process.exit(0)}
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const old=path.resolve(process.env.TIDE_PRIOR_DIR),now=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.gz':'application/gzip','.svg':'image/svg+xml'};
let root=now,requests=[];const server=http.createServer((req,res)=>{try{let u=new URL(req.url,'http://localhost'),f=path.resolve(root,u.pathname.slice(1)||'index.html');requests.push(u.pathname);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())throw 0;res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(f).pipe(res)}catch{res.statusCode=404;res.end()}});
async function controlled(p){await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:30000})}
async function start(p){if(!await p.locator('#waterBetaOpen').isVisible())for(let i=0;i<7;i++)await p.locator('#mainVersion').click();await p.click('#waterBetaOpen');await p.click('#waterBetaConsent')}
async function recognize(p,files){await p.setInputFiles('#waterBetaFile',files);await p.waitForFunction(()=>!document.getElementById('waterBetaResults').hidden||document.getElementById('waterBetaStatus').textContent.startsWith('未能计算'),{},{timeout:90000});assert(await p.locator('#waterBetaResults').isVisible(),await p.locator('#waterBetaStatus').innerText());return p.locator('.waterEvent').evaluateAll(es=>es.map(x=>({kind:x.dataset.kind,start:x.dataset.start,end:x.dataset.end,values:[...x.querySelectorAll('.waterVolumeGrid strong,.waterTrialRange strong')].map(y=>y.textContent)})))}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
try{browser=await chromium.launch({headless:true,executablePath:process.env.TIDE_CHROME,args:['--no-sandbox']});
 // Cold V3.5.3: homepage neither executes nor prefetches the heavy models.
 const fresh=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'}),q=await fresh.newPage();
 await q.goto(base);await controlled(q);assert.equal(await q.evaluate(()=>!!window.WaterDayCrosscheckModel),false);
 assert(!requests.some(x=>/water-model-|water-day-crosscheck-model/.test(x)),'cold home loads no heavy models');
 assert(!requests.some(x=>x.includes('/vendor/ocr/')),'cold home loads no OCR');
 const c0=await q.evaluate(async()=>{const c=await caches.open('tide-v353-1');return (await c.keys()).length});console.log('cold shell asset count',c0);
 await start(q);const first=await recognize(q,process.env.WATER_TEST_PNG);
 assert(await q.evaluate(()=>!!window.WaterDayCrosscheckModel&&!!window.WaterCrosscheckModel),'comparison models loaded');
 assert(!requests.some(x=>x.endsWith('/tesseract-core-lstm.wasm')),'duplicate standalone WASM never requested');
 const keys=await q.evaluate(async()=>{const c=await caches.open('tide-ocr-r1');return (await c.keys()).map(x=>x.url)});assert(keys.some(x=>x.endsWith('tesseract-core-lstm.wasm.js')));console.log('cold recognition cached',keys.length);
 await fresh.setOffline(true);await q.reload();await controlled(q);await start(q);const second=await recognize(q,process.env.WATER_TEST_PNG);assert.deepEqual(first,second,'warm offline screenshot result unchanged');
 if(process.env.WATER_TEST_3D){await q.click('#waterModePair');const pair=await recognize(q,[process.env.WATER_TEST_PNG,process.env.WATER_TEST_3D]);assert(pair.length>0);console.log('offline paired recognition',pair.length)}
 await fresh.close();
 // Existing V3.5.2 session: same origin and local history, migrated heavy assets.
 root=old;requests=[];const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'}),p=await ctx.newPage();
 await p.goto(base);await controlled(p);assert((await p.locator('#mainVersion').innerText()).includes('3.5.2'));await start(p);
 const before=await recognize(p,process.env.WATER_TEST_PNG);
 const data=await p.evaluate(()=>{const h=[{start:1797965760000,end:1797973860000,volume:12.34,kind:'引水估算',confirmed:true}];localStorage.setItem('tide-water-beta-history-v1',JSON.stringify(h));return JSON.stringify(h)});
 root=now;requests=[];await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration(),previous=navigator.serviceWorker.controller;const changed=new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('controller did not change')),30000);const on=()=>{if(navigator.serviceWorker.controller!==previous){clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',on);res()}};navigator.serviceWorker.addEventListener('controllerchange',on)});await reg.update();await changed});
 await p.waitForFunction(async()=>{const k=await caches.keys();return k.includes('tide-v353-1')&&!k.includes('tide-v352-1')},{},{timeout:30000});
 await p.reload();await controlled(p);assert((await p.locator('#mainVersion').innerText()).includes('3.5.3'));
 assert.equal(await p.evaluate(()=>localStorage.getItem('tide-water-beta-history-v1')),data);
 assert(!requests.some(x=>x.includes('/vendor/ocr/')),'upgrade reused OCR without fetching');
 const migrated=await p.evaluate(async()=>{const c=await caches.open('tide-ocr-r1');return (await c.keys()).length});assert(migrated>=3);await ctx.setOffline(true);await start(p);
 const after=await recognize(p,process.env.WATER_TEST_PNG);assert.deepEqual(before,after,'upgraded offline exact original results');console.log('PASS cache migration, original local records, cold/warm/offline results',migrated);
 // Rehearse a safe same-address rollback (stable branch assets served again).
 await ctx.setOffline(false);root=old;await p.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration(),previous=navigator.serviceWorker.controller;const changed=new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('rollback controller did not change')),30000);const on=()=>{if(navigator.serviceWorker.controller!==previous){clearTimeout(timer);navigator.serviceWorker.removeEventListener('controllerchange',on);res()}};navigator.serviceWorker.addEventListener('controllerchange',on)});await reg.update();await changed});
 await p.reload();await controlled(p);assert((await p.locator('#mainVersion').innerText()).includes('3.5.2'));assert.equal(await p.evaluate(()=>localStorage.getItem('tide-water-beta-history-v1')),data);await start(p);assert.deepEqual(await recognize(p,process.env.WATER_TEST_PNG),before);console.log('PASS rollback to 3.5.2 at same address, history and estimate preserved');await ctx.close();
}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
