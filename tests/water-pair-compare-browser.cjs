/* Private fixture comparison; no remote requests, no files checked into repository. */
if(process.env.TIDE_BROWSER_TEST!=='1'||!process.env.WATER_TEST_3D){console.log('SKIP paired real chart comparison');process.exit(0)}
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.gz':'application/gzip','.json':'application/json'};
const server=http.createServer((req,res)=>{try{const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1))||'index.html');if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())throw 0;res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)}catch(e){res.statusCode=404;res.end()}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;try{browser=await chromium.launch({headless:true,executablePath:process.env.TIDE_CHROME,args:['--no-sandbox']});let page=await browser.newPage();await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());await page.goto(origin);for(const [day,multi] of [[process.env.WATER_TEST_PNG,process.env.WATER_TEST_3D],[process.env.WATER_TEST_EARLY_DAY,process.env.WATER_TEST_EARLY_MULTI]]){
 if(!day||!multi)continue;const data=[day,multi].map(x=>fs.readFileSync(x).toString('base64'));
 const result=await page.evaluate(async encoded=>{
  const read=async x=>WaterOCR.analyze(new File([Uint8Array.from(atob(x),c=>c.charCodeAt(0))],'chart.png',{type:'image/png'}));
  const d=await read(encoded[0]),m=await read(encoded[1]),p=WaterPair.combine(d,m);
  const fmt=i=>i===null||i===undefined?null:new Date(m.series.start+i*300000+8*3600000).toISOString().slice(5,16).replace('T',' ');
  const paired=p.events.filter(e=>e.kind==='pairedDay').map(e=>{const old=m.events.find(q=>q.start===e.threeStart&&q.end===e.threeEnd),prior=old&&WaterMulti.preview(m.series,old.start,old.end);return {oldStart:fmt(e.threeStart),oldEnd:fmt(e.threeEnd),newStart:fmt(e.start),newEnd:fmt(e.end),before:prior?.volume??null,after:e.volume,reference:d.events.find(q=>q.kind==='引水估算'&&d.series.start+q.start*300000===m.series.start+e.start*300000)?.volume}});
  const early=p.events.filter(e=>e.kind==='earlyClose').map(e=>({oldStart:fmt(e.threeStart),oldEnd:fmt(e.threeEnd),newStart:fmt(e.start),newEnd:fmt(e.end),source:e.source}));
  return{paired,early,summary:p.events.map(e=>({kind:e.kind,source:e.source})),quality:p.meta.pairQuality,stress:p.meta.boundaryStress,uncovered:p.events.filter(e=>e.kind==='candidate').map(e=>({start:fmt(e.start),end:fmt(e.end),repeatable:WaterMulti.stability(p.series,e)?.consistent,range:WaterMulti.pairedSensitivity(p.series,e,p.meta.boundaryStress)}))}
 },data);
 assert(result.paired.every(q=>q.reference===q.after),'paired values must equal stable day estimator');
 console.log(path.basename(day),path.basename(multi),JSON.stringify(result));
 }
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1})
