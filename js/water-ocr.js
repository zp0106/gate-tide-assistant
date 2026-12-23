/* Same-origin OCR asset loading. Source images stay in this browser. */
(function(root){
'use strict';
let loader=null;
function timed(p,ms,msg,onLate){let timer,expired=false;return Promise.race([Promise.resolve(p).then(v=>{if(expired&&onLate)onLate(v);return v}),new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;reject(Error(msg))},ms)})]).finally(()=>clearTimeout(timer))}
function loadLibrary(){if(root.Tesseract)return Promise.resolve();if(loader)return loader;loader=new Promise((resolve,reject)=>{let s=document.createElement('script');s.src=new URL('./vendor/ocr/tesseract.min.js',document.baseURI).href;s.onload=resolve;s.onerror=()=>{loader=null;s.remove();reject(Error('本地文字识别组件加载失败，请联网后重试'))};document.head.append(s)});return loader}
function crop(canvas,box,scale=3){let [x,y,x1,y1]=box.map(Math.round);x=Math.max(0,x);y=Math.max(0,y);x1=Math.min(canvas.width,x1);y1=Math.min(canvas.height,y1);let c=document.createElement('canvas');c.width=Math.max(1,(x1-x)*scale);c.height=Math.max(1,(y1-y)*scale);let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(canvas,x,y,x1-x,y1-y,0,0,c.width,c.height);return {canvas:c,box:[x,y,x1,y1],scale}}
async function imageCanvas(file){if(!file||!file.type.startsWith('image/')||file.size>20*1024*1024)throw Error('请选择清晰的 PNG、JPEG 等截图（不超过20MB）');let url=URL.createObjectURL(file);try{let img=new Image();img.src=url;await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('无法解码该图片，请选原始截图'))});if(img.naturalWidth*img.naturalHeight>12000000)throw Error('图片尺寸过大，请使用原始一天截图');let c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;let ct=c.getContext('2d',{willReadFrequently:true});ct.fillStyle='#fff';ct.fillRect(0,0,c.width,c.height);ct.drawImage(img,0,0);return c}finally{URL.revokeObjectURL(url)}}
async function analyze(file,progress=()=>{},now=Date.now(),referenceGeometry=null){
 const canvas=await imageCanvas(file),w=canvas.width,h=canvas.height;progress('正在定位图表…');
 const image=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h),g=WaterImage.findGrid(image);let worker;
 try{
  await timed(loadLibrary(),30000,'文字识别组件加载超时，请联网后重试');progress('加载本地识别组件…');
  const base=new URL('./vendor/ocr/',document.baseURI);
  worker=await timed(Tesseract.createWorker('eng',1,{workerPath:new URL('worker.min.js',base).href,corePath:new URL('tesseract-core-lstm.wasm.js',base).href,langPath:base.href,workerBlobURL:false,gzip:true,cacheMethod:'write',errorHandler:()=>{}}),45000,'本机识别组件初始化超时，请联网后重试',w=>w.terminate().catch(()=>{}));
  async function recognize(box,psm,allow){let c=crop(canvas,box);await worker.setParameters({tessedit_pageseg_mode:String(psm),tessedit_char_whitelist:allow});let result=await timed(worker.recognize(c.canvas,{}, {text:true,tsv:true}),30000,'文字识别超时，请选择更清晰的一天图');return WaterImage.parseWords(result.data.tsv,c.box,c.scale)}
  progress('校验时间轴与水位刻度…');
  let xWords=await recognize([Math.max(0,g.x0-w*.10),g.yEnd+2*w/945,Math.min(w,g.x1+w*.067),g.yEnd+w*.039],7,'0123456789-: ');
  const time=WaterImage.timeAxis(WaterImage.parseTimeWords(xWords),g.x0,g.x1,now,true);const multi=time.count===864,fit=multi?WaterImage.consensusVertical:WaterImage.verticalFit;
  // Correct the plotting origin BEFORE cropping vertical axis text; a leftward
  // false edge otherwise cuts digits off compressed charts.
  let chartGrid=multi?WaterMultiImage.repairHorizontal(g,time):g;
  if(multi&&referenceGeometry)chartGrid=WaterMultiImage.repairFromDay(chartGrid,time,referenceGeometry);
  const k=chartGrid;
  let yw=await recognize([k.x0-w*.075,k.origin-w*.023,k.x0,k.yEnd+w*.014],6,'0123456789.');
  let y=fit(yw,k);
  if(!y){let extra=[];for(let i=0;i<7;i++){let cy=k.origin+i*k.spacing,part=await recognize([k.x0-w*.08,cy-k.spacing*.38,k.x0-1,cy+k.spacing*.38],7,'0123456789.');if(part.length)extra.push({t:part.map(p=>p.t).join(''),y:cy,x:k.x0-1})}y=fit(extra,k);if(!y&&multi&&referenceGeometry)y=WaterImage.referenceVertical(extra,k,referenceGeometry)||WaterImage.referenceVertical(yw,k,referenceGeometry)}
  if(!y)throw Error('水位刻度无法交叉核验，请使用完整清晰的一天图');
  progress('正在提取两条曲线并计算…');let traced;
  try{traced=multi?WaterMultiImage.trace(image,chartGrid,y):WaterImage.trace(image,g,y)}
  catch(e){if(!multi||!referenceGeometry||!(/曲线遮挡过多/.test(e?.message||'')))throw e;progress('压缩图备用识别，待双图核验…');traced=WaterMultiImage.trace(image,chartGrid,y,true)}
  let series={start:time.start,...traced};
  if(!(multi?WaterMulti.valid(series):WaterEstimate.validSeries(series)))throw Error('识别后的水位数据无效，未进行计算');
  // Return no image bytes; just local reconstructed series and quality metadata.
  let anchors=[],tableCount=0;
  if(multi&&h>g.yEnd+200){progress('辅助校验可见历史水位表…');try{const words=await recognize([w*.02,Math.max(g.yEnd+w*.18,h*.51),w*.94,h*.94],6,'0123456789-:. ');const rows=WaterMultiImage.tableRows(words,w);tableCount=rows.length;anchors=WaterMultiImage.checkTable(image,chartGrid,y,series,rows)}catch(e){/* Table is optional, not a reason to reject valid curves. */}}
  let events=multi?WaterMulti.classify(series):WaterEstimate.detect(series);
  if(!multi){const extra=WaterMulti.classify(series).filter(e=>e.kind==='partial'||e.kind==='noResponse'||e.kind==='earlyClose').filter(e=>!events.some(d=>(e.kind==='partial'||e.kind==='earlyClose')&&(e.end===null?d.end>=e.start:d.start<=e.end&&d.end>=e.start)||e.kind==='noResponse'&&e.peak>=d.start&&e.peak<=d.end));events=[...events,...extra].sort((a,b)=>(a.start??a.peak??a.end)-(b.start??b.peak??b.end))}
  return {series,events,meta:{width:w,height:h,days:multi?3:1,missing:series.gaps,pixelMetres:y.dy/g.spacing,axisCount:time.points.length,anchors,tableCount,restored:series.restored||0,axisRepaired:!!series.axisRepaired,axisRepairedFromDay:!!chartGrid.axisRepairedFromDay,relaxedTrace:!!series.relaxedTrace,dayVerifiedAxis:!!y.dayVerified,geometry:{width:w,height:h,x0:chartGrid.x0,x1:chartGrid.x1,origin:chartGrid.origin,spacing:chartGrid.spacing,axisTop:y.top,axisDy:y.dy}}};
 }finally{if(worker)await worker.terminate().catch(()=>{});canvas.width=canvas.height=1}
}
root.WaterOCR={analyze};
})(globalThis);
