/* Authorized private local fixtures only, no remote image upload. */
if(process.env.TIDE_BROWSER_TEST!=='1'||!process.env.WATER_TEST_PNG||!process.env.WATER_TEST_3D){console.log('SKIP private crosscheck browser fixture');process.exit(0)}
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{try{const p=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())throw 0;res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)}catch{res.statusCode=404;res.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let b;try{
 b=await chromium.launch({executablePath:process.env.TIDE_CHROME,headless:true,args:['--no-sandbox']});const origin='http://127.0.0.1:'+server.address().port;
 for(const w of (process.env.TIDE_CROSSCHECK_WARN?[390]:[390,1280])){
  const p=await b.newPage({viewport:{width:w,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());await p.goto(origin);assert(!(await p.locator('#waterBetaOpen').isVisible()));for(let i=0;i<7;i++)await p.locator('#mainVersion').click();assert(await p.locator('#waterBetaOpen').isVisible());
  if(process.env.TIDE_CROSSCHECK_WARN){const fixtures=JSON.parse(fs.readFileSync(process.env.TIDE_CROSSCHECK_WARN,'utf8')).result;await p.evaluate(records=>{let i=0;WaterOCR.analyze=async()=>JSON.parse(JSON.stringify(records[i++%records.length]));},fixtures)}

  await p.evaluate(()=>{const o=WaterResearch.combine;WaterResearch.combine=(...a)=>{const r=o(...a);window.baseline=JSON.parse(JSON.stringify(r));return r};const c=WaterCrosscheck.attach;WaterCrosscheck.attach=(...a)=>{const r=c(...a);window.compare=JSON.parse(JSON.stringify(r));if(window.testForcedDisagreement){for(const e of r.events)if(e.crosscheck){const a=e.crosscheck.a,b=a*1.4;e.crosscheck={a,b,...WaterCrosscheck.assess(a,b)}}}return r}});
  if(process.env.TIDE_CROSSCHECK_WARN)await p.evaluate(()=>window.testForcedDisagreement=true);await p.click('#waterBetaOpen');await p.click('#waterBetaConsent');await p.click('#waterModePair');await p.setInputFiles('#waterBetaFile',[process.env.WATER_TEST_PNG,process.env.WATER_TEST_3D]);
  await p.waitForFunction(()=>!document.querySelector('#waterBetaResults').hidden||document.querySelector('#waterBetaStatus').textContent.startsWith('未能计算'),{},{timeout:120000});
  assert(await p.locator('#waterBetaResults').isVisible(),await p.locator('#waterBetaStatus').innerText());
  const result=await p.evaluate(()=>({a:window.baseline?.events,b:window.compare?.events,shown:document.querySelectorAll('.waterCrosscheck').length,visible:Array.from(document.querySelectorAll('.waterCrosscheck')).map(x=>x.innerText),early:[...document.querySelectorAll('[data-kind="earlyClose"]')].map(x=>x.querySelector('.waterVolumeGrid')?.innerText),overflow:document.documentElement.scrollWidth>innerWidth}));
  assert(result.a&&result.b,'browser executed crosscheck');assert.deepEqual(result.a,result.b.map(({crosscheck,...r})=>r),'A event estimates and old types unchanged');
  assert(result.shown>0,'at least one eligible comparison rendered');assert(result.visible.every(t=>t.includes('A 正式算法')&&t.includes('B 第三轮算法')&&t.includes('两套差异')),'both distinct labels and difference shown');
  if(process.env.TIDE_CROSSCHECK_WARN)assert(result.visible.some(t=>t.includes('本潮水量估算分歧较大')&&t.includes('暂不自动选取任何一套')),'high disagreement warning displayed');assert(!result.overflow,'page mobile overflow');assert(result.early.every(x=>!x||x.includes('累积引水量')),'old early calculation intact');
  console.log('PASS width',w,'crosschecks',result.shown,'old events unchanged',result.a.length);await p.close();
 }
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
