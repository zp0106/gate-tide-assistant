/* Optional local browser acceptance. Real private screenshots supplied via local env paths, never committed. */
if(process.env.TIDE_BROWSER_TEST!=='1'){console.log('SKIP browser acceptance (set TIDE_BROWSER_TEST=1)');process.exit(0)}
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.wasm':'application/wasm','.gz':'application/gzip'};
const server=http.createServer((req,res)=>{try{const url=new URL(req.url,'http://127.0.0.1'),rel=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)),p=path.resolve(root,rel);
 if(!p.startsWith(root+path.sep)||!fs.statSync(p).isFile())throw Error('not found');res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res)
}catch(e){res.statusCode=404;res.end('not found')}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;try{browser=await chromium.launch({headless:true,executablePath:process.env.TIDE_CHROME||undefined,args:['--no-sandbox']});
for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const ctx=await browser.newContext({viewport,serviceWorkers:'block',isMobile:viewport.width<500,hasTouch:viewport.width<500});
 const page=await ctx.newPage(),requests=[],errors=[];page.on('request',r=>requests.push({url:r.url(),method:r.method()}));page.on('pageerror',e=>errors.push(e.message));
 await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin);for(let i=0;i<7;i++)await page.click("#mainVersion");
 assert(await page.locator('#waterOpen').isVisible());assert(await page.locator('#waterBetaOpen').isVisible());
 assert(await page.evaluate(()=>{const a=document.getElementById('waterOpen'),b=document.getElementById('waterBetaOpen');return a.parentElement!==b.parentElement&&a.parentElement.nextElementSibling===b.parentElement&&a.parentElement.dataset.homeModule==='water'&&b.parentElement.dataset.homeModule==='waterEstimate'}),'water and estimate are independent, adjacent by default');
 if(process.env.WATER_HOME_PREVIEW&&viewport.width<500){await page.locator('[data-home-module="water"]').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WATER_HOME_PREVIEW})}
 // Real controls: hide the estimate alone, move it above water, and persist on reload.
 await page.click('[data-tab=settings]');const label='每潮引水估算（测试版）';
 const control=(verb,name=label)=>page.getByRole('button',{name:verb+name,exact:true});
 if(process.env.WATER_LAYOUT_PREVIEW&&viewport.width<500){await page.locator('#layoutList').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WATER_LAYOUT_PREVIEW})}
 await control('隐藏').click();await page.click('[data-tab=home]');assert(await page.locator('#waterOpen').isVisible());assert(!(await page.locator('#waterBetaOpen').isVisible()));
 await page.click('[data-tab=settings]');await control('显示').click();await control('上移').click();await page.reload();await page.click('[data-tab=home]');assert(await page.evaluate(()=>document.querySelector('[data-home-module=waterEstimate]').nextElementSibling===document.querySelector('[data-home-module=water]')));
 await page.click('[data-tab=settings]');await control('隐藏','九曲河水情监控').click();await page.click('[data-tab=home]');assert(!(await page.locator('#waterOpen').isVisible()));assert(await page.locator('#waterBetaOpen').isVisible());
 await page.click('[data-tab=settings]');await page.click('#layoutReset');await page.click('[data-tab=home]');assert(await page.locator('#waterOpen').isVisible());assert(await page.locator('#waterBetaOpen').isVisible());
 await page.click('#waterBetaOpen');assert(await page.locator('#waterBetaRisk').isVisible());assert((await page.locator('#waterBetaRisk').innerText()).includes('不得用于闸门调度'));
 await page.click('#waterBetaDecline');assert(await page.locator('#waterOpen').isVisible());assert(!requests.some(x=>x.url.includes('/vendor/ocr/')));
 await page.click('#waterBetaOpen');
 for(const id of ['waterBetaTrend','waterBetaChoose','waterBetaStatus','waterBetaHistory','waterBetaResults'])assert(!(await page.locator('#'+id).isVisible()),id+' visible before consent');
 assert(await page.locator('#waterBetaFile').isDisabled());
 if(process.env.WATER_GATE_PREVIEW&&viewport.width<500)await page.screenshot({path:process.env.WATER_GATE_PREVIEW+'-before.png',fullPage:true});
 await page.click('#waterBetaConsent');
 assert(!(await page.locator('#waterBetaRisk').isVisible()));
 assert(await page.locator('#waterBetaChoose').isVisible());
 assert(await page.locator('#waterBetaFile').isEnabled());
 if(process.env.WATER_GATE_PREVIEW&&viewport.width<500)await page.screenshot({path:process.env.WATER_GATE_PREVIEW+'-after.png',fullPage:true});
 await page.click('#waterBetaLock');
 assert(await page.locator('#waterBetaRisk').isVisible());
 assert(!(await page.locator('#waterBetaChoose').isVisible()));
 if(process.env.WATER_TEST_PNG){
   await page.setInputFiles('#waterBetaFile',process.env.WATER_TEST_PNG);await page.waitForTimeout(80);assert(!requests.some(x=>x.url.includes('/vendor/ocr/')),'no OCR before explicit consent');
   const chooser=page.waitForEvent('filechooser');await page.click('#waterBetaConsent');await page.click('#waterBetaChoose');await(await chooser).setFiles(process.env.WATER_TEST_PNG);
   await page.waitForFunction(()=>document.querySelector('#waterBetaResults').hidden===false||document.getElementById('waterBetaStatus').textContent.startsWith('未能计算'),{},{timeout:60000});
   assert(await page.locator('#waterBetaResults').isVisible(),await page.locator('#waterBetaStatus').innerText());
   const count=await page.locator('#waterBetaEvents [data-kind="引水估算"]').count();assert.equal(count,2);
   if(process.env.WATER_BETA_PREVIEW&&viewport.width<500){await page.locator('#waterBetaResults').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WATER_BETA_PREVIEW,fullPage:true})}
   await page.getByText('查看、修正及保存',{exact:true}).first().click();assert(await page.locator('#waterBetaCorrection').isVisible());
   await page.locator('#waterBetaStartRange').evaluate(e=>{e.value=Number(e.value)+1;e.dispatchEvent(new Event('input',{bubbles:true}))});
   assert(await page.locator('#waterBetaSave').isEnabled());await page.check('#waterBetaConfirmed');
   await page.click('#waterBetaSave');await page.click('#waterBetaSave');assert.equal(await page.locator('#waterBetaHistory .waterHistoryRow').count(),1);
   const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('tide-water-beta-history-v1')));
   assert.equal(data.length,1);assert(data[0].confirmed);assert(!JSON.stringify(data).includes('data:image'));

   if(process.env.WATER_TEST_3D){
    await page.click('#waterModePair');const chooser2=page.waitForEvent('filechooser');await page.click('#waterBetaChoose');await(await chooser2).setFiles([process.env.WATER_TEST_PNG,process.env.WATER_TEST_3D]);
    await page.waitForFunction(()=>!document.querySelector('#waterBetaResults').hidden||document.getElementById('waterBetaStatus').textContent.startsWith('未能计算'),{},{timeout:90000});
    assert(await page.locator('#waterBetaResults').isVisible(),await page.locator('#waterBetaStatus').innerText());console.log('THREE',await page.locator('#waterBetaTideSummary').innerText(),await page.locator('#waterBetaAnchors').innerText());
    assert.equal(await page.locator('#waterBetaEvents [data-kind="pairedDay"]').count(),2);assert.equal(await page.locator('#waterBetaEvents [data-kind="candidate"]').count(),2);assert.equal(await page.locator('#waterBetaEvents [data-kind="noResponse"]').count(),2);
    assert(!(await page.locator('#waterBetaEvents [data-kind="candidate"]').first().innerText()).includes('累积引水量（估算）'),'no automatic three-day point numbers');
    if(process.env.WATER_MULTI_PREVIEW&&viewport.width<500){await page.locator('#waterBetaTideSummary').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WATER_MULTI_PREVIEW,fullPage:true})}
    await page.getByText('查看候选与复核时间',{exact:true}).last().click();assert(await page.locator('#waterBetaSave').isHidden());assert((await page.locator('#waterBetaRecalc').innerText()).includes('须先核对'));
    await page.check('#waterBetaConfirmed');assert((await page.locator('#waterBetaRecalc').innerText()).includes('三天图粗略试算'));assert(await page.locator('#waterBetaSave').isHidden());assert.equal(await page.locator('#waterBetaHistory .waterHistoryRow').count(),1);
   }
   if(process.env.WATER_TEST_EDGE){await page.click('#waterModeDay');const chooser3=page.waitForEvent('filechooser');await page.click('#waterBetaChoose');await(await chooser3).setFiles(process.env.WATER_TEST_EDGE);await page.waitForFunction(()=>!document.querySelector('#waterBetaResults').hidden||document.getElementById('waterBetaStatus').textContent.startsWith('未能计算'),{},{timeout:90000});assert(await page.locator('#waterBetaResults').isVisible(),await page.locator('#waterBetaStatus').innerText());assert.equal(await page.locator('#waterBetaEvents [data-kind="引水估算"]').count(),1);assert.equal(await page.locator('#waterBetaEvents [data-kind="partial"]').count(),2);assert((await page.locator('#waterBetaEvents [data-kind="partial"]').first().innerText()).includes('疑似关闸'));assert((await page.locator('#waterBetaEvents [data-kind="partial"]').last().innerText()).includes('疑似开闸'));
      if(process.env.WATER_EDGE_PREVIEW&&viewport.width<500){await page.locator('#waterBetaTideSummary').scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WATER_EDGE_PREVIEW,fullPage:true})}
   }
   for(const fixture of [process.env.WATER_TEST_EARLY_DAY,process.env.WATER_TEST_EARLY_MULTI]){if(!fixture)continue;
    const multi=fixture===process.env.WATER_TEST_EARLY_MULTI;if(multi)await page.click('#waterModePair');else if(await page.locator('#waterModeDay').getAttribute('aria-pressed')!=='true')await page.click('#waterModeDay');
    const ch=page.waitForEvent('filechooser');await page.click('#waterBetaChoose');await(await ch).setFiles(multi?[process.env.WATER_TEST_EARLY_DAY,fixture]:fixture);
    await page.waitForFunction(()=>!document.querySelector('#waterBetaResults').hidden||document.getElementById('waterBetaStatus').textContent.startsWith('未能计算'),{},{timeout:90000});
    assert(await page.locator('#waterBetaResults').isVisible(),await page.locator('#waterBetaStatus').innerText());
    const card=page.locator('#waterBetaEvents [data-kind="earlyClose"]');assert.equal(await card.count(),1,await page.locator('#waterBetaEvents').innerText());
    assert.equal(await card.locator('.waterTideTime').count(),2);
    if(multi){assert.equal(await page.locator('#waterBetaEvents [data-kind="pairedDay"]').count(),1);assert((await card.innerText()).includes('一天图读数试算'));assert((await card.innerText()).includes('万m³'));assert((await card.innerText()).includes('不保存或计入历史'));await card.getByRole('button',{name:'查看、修正及重算'}).click();assert(await page.locator('#waterBetaSave').isHidden());assert((await page.locator('#waterBetaRecalc').innerText()).includes('须先核对'));await page.check('#waterBetaConfirmed');assert((await page.locator('#waterBetaRecalc').innerText()).includes('三天图粗略试算'));assert(await page.locator('#waterBetaSave').isHidden())}
    else{
     assert((await card.innerText()).includes('自动试算'));assert((await card.innerText()).includes('万m³'));
     await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>{window.__waterCopy=v}}}));
     await card.getByRole('button',{name:'复制本潮估算'}).click();assert((await page.evaluate(()=>window.__waterCopy)).includes('疑似提前关闸'));assert((await page.evaluate(()=>window.__waterCopy)).includes('非实测水量'));
     await card.getByRole('button',{name:'查看、修正及重算'}).click();assert(await page.locator('#waterBetaSave').isDisabled());
     const before=await page.locator('#waterBetaRecalc').innerText();
     await page.locator('#waterBetaEndRange').evaluate(e=>{e.value=Number(e.value)+1;e.dispatchEvent(new Event('input',{bubbles:true}))});
     assert.notEqual(await page.locator('#waterBetaRecalc').innerText(),before);assert(await page.locator('#waterBetaSave').isDisabled());
     await page.locator('#waterBetaCopyResult').click();assert((await page.evaluate(()=>window.__waterCopy)).includes('180 分钟'));
     await page.check('#waterBetaConfirmed');assert(await page.locator('#waterBetaSave').isEnabled());assert.equal(await page.locator('#waterBetaHistory .waterHistoryRow').count(),1);
    }
    console.log('EARLY',await card.innerText());
    if(fixture===process.env.WATER_TEST_EARLY_MULTI&&process.env.WATER_EARLY_PREVIEW&&viewport.width<500){await card.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.WATER_EARLY_PREVIEW});}
   }
   await page.reload();await page.click('#waterBetaOpen');assert(!(await page.locator('#waterBetaHistory').isVisible()));await page.click('#waterBetaConsent');assert.equal(await page.locator('#waterBetaHistory .waterHistoryRow').count(),1);
   await page.click('[data-tab=home]');await page.click('#waterBetaOpen');assert(await page.locator('#waterBetaRisk').isVisible());assert(!(await page.locator('#waterBetaHistory').isVisible()));
 }else{
   // Zero data network behavior tested separately without a screenshot.
   assert(!(await page.locator('#waterBetaResults').isVisible()));
 }
 assert(!requests.some(x=>x.method==='POST'||x.method==='PUT'),'unexpected upload');
 assert(!requests.filter(x=>x.url.includes('ocr')).some(x=>!x.url.startsWith(origin)),'external OCR');
 assert.equal(errors.length,0,errors.join('\n'));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
 await ctx.close();console.log('PASS browser '+viewport.width+'px risk gate, local history, recognition and rejection'+(process.env.WATER_TEST_PNG?'':' (no image fixture supplied)'))
}
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
