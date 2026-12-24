if(process.env.TIDE_BROWSER_TEST!=='1'){console.log('SKIP browser');process.exit(0)}
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'};
const server=http.createServer((req,res)=>{try{let p=path.resolve(root,new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())throw 0;res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)}catch{res.statusCode=404;res.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let b;try{
 b=await chromium.launch({executablePath:process.env.TIDE_CHROME,headless:true,args:['--no-sandbox']});
 for(const width of [390,1280]){
  const p=await b.newPage({viewport:{width,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());await p.goto(origin);
  assert(!(await p.locator('#waterBetaOpen').isVisible()),'default hidden');
  await p.click('[data-tab=settings]');assert(!(await p.locator('[data-layout-module=waterEstimate]').isVisible()),'settings hidden');await p.click('[data-tab=home]');
  for(let i=0;i<6;i++)await p.click('#mainVersion');assert(!(await p.locator('#waterBetaOpen').isVisible()),'six taps not enough');await p.click('#mainVersion');assert(await p.locator('#waterBetaOpen').isVisible(),'seventh unlocks');
  await p.reload();assert(await p.locator('#waterBetaOpen').isVisible(),'unlock persists');
  await p.click('#waterBetaOpen');assert(await p.locator('#waterBetaRisk').isVisible());assert(!(await p.locator('#waterBetaWorkspace').isVisible()),'risk consent still required');
  await p.click('#waterBetaConsent');assert(await p.locator('#waterBetaWorkspace').isVisible());
  for(let i=0;i<7;i++)await p.click('#mainVersion');assert(!(await p.locator('#waterBeta').isVisible()),'re-lock closes workspace');assert(!(await p.locator('#waterBetaOpen').isVisible()));
  await p.reload();assert(!(await p.locator('#waterBetaOpen').isVisible()),'re-lock persists');
  console.log('PASS seven taps, home/settings hidden, persistent unlock, risk consent, relock',width);await p.close();
 }
}finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
