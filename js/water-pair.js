/* Paired local screenshots. Use one-day estimates directly where supported;
 * no raw images, extrapolated calibration, or three-day history writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterPair=api})(globalThis,function(){
'use strict';
const STEP=300000,finiteSeries=(s,n)=>s&&Number.isFinite(s.start)&&s.inner?.length===n&&s.outer?.length===n&&[...s.inner,...s.outer].every(v=>Number.isFinite(v)&&v>=0&&v<=30);
const quantile=(v,q)=>{let a=v.slice().sort((x,y)=>x-y);return a[Math.floor((a.length-1)*q)]};
const mean=a=>a.reduce((v,x)=>v+x,0)/a.length;
function combine(day,multi){
 if(day?.meta?.days!==1||multi?.meta?.days!==3||!finiteSeries(day.series,288)||!finiteSeries(multi.series,864)||!Array.isArray(day.events)||!Array.isArray(multi.events))throw Error('请提供一张一天图和一张三天图');
 const a=day.series,b=multi.series,offset=(a.start-b.start)/STEP;
 if(!Number.isInteger(offset)||offset<0||offset+288>864)throw Error('两张图的时间范围不匹配，请截取包含同一天的一天图和三天图');
 const inner=a.inner.map((v,i)=>Math.abs(v-b.inner[offset+i])),outer=a.outer.map((v,i)=>Math.abs(v-b.outer[offset+i]));
 const quality={innerMean:mean(inner),outerMean:mean(outer),innerMedian:quantile(inner,.5),outerMedian:quantile(outer,.5),innerP90:quantile(inner,.9),outerP90:quantile(outer,.9)};
 if(quality.innerMedian>.045||quality.outerMedian>.07||quality.innerP90>.12||quality.outerP90>.18)throw Error('同一时间段曲线差异过大，不能可靠合并，请检查两张截图是否来自同一水情页面');
 const events=multi.events.map(e=>({...e,source:'three-only'})),used=new Set(),stress=[];
 const conflict=(q)=>({...q,kind:q.kind==='noResponse'?'unclear':q.kind,source:'pair-conflict',reason:'两图潮次或边界存在冲突，需复核，不自动估算。'});
 const overlaps=(q,e)=>Number.isInteger(q.start)&&Number.isInteger(q.end)&&q.start<e.end&&q.end>e.start;
 const peakInside=(q,e)=>['noResponse','unclear'].includes(q.kind)&&Number.isInteger(q.peak)&&q.peak>=e.start&&q.peak<=e.end;
 const nearest=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&Math.abs(x-y)<=9;
 const project=e=>({...e,start:Number.isInteger(e.start)?e.start+offset:null,end:Number.isInteger(e.end)?e.end+offset:null,peak:Number.isInteger(e.peak)?e.peak+offset:null});
 // First use independently calculated full day tides or observed early-recession candidates.
 for(const original of day.events){
  if(!['引水估算','earlyClose'].includes(original.kind)||!Number.isInteger(original.start)||!Number.isInteger(original.end)||original.start<2||original.end>=286)continue;
  const e=project(original);const hits=[];
  for(let i=0;i<events.length;i++){
   if(used.has(i))continue;const q=events[i];if(!['candidate','partial','earlyClose'].includes(q.kind))continue;
   if((q.start===null||nearest(q.start,e.start))&&(q.end===null||nearest(q.end,e.end))&&(q.start!==null||q.end!==null))hits.push(i)
  }
  const conflicts=events.map((q,i)=>({q,i})).filter(({q,i})=>!used.has(i)&&(peakInside(q,e)||(['candidate','partial','earlyClose'].includes(q.kind)&&overlaps(q,e)))).map(({i})=>i);
  if(hits.length!==1){
   // Preserve one independent day result only if there isn't ambiguous or contradictory evidence.
   if(hits.length>1||conflicts.length){
    for(const i of new Set([...hits,...conflicts])){events[i]=conflict(events[i]);used.add(i)}
    continue
   }
   events.push({...e,kind:original.kind==='earlyClose'?'earlyClose':'pairedDay',source:'day-only',review:true,threeStart:null,threeEnd:null});
   used.add(events.length-1);continue
  }
  const i=hits[0],q=events[i];used.add(i);
  if(conflicts.some(j=>j!==i)){for(const j of new Set([i,...conflicts])){events[j]=conflict(events[j]);used.add(j)}continue}
  if(original.kind==='引水估算'&&q.kind==='earlyClose'){
   events[i]={...q,source:'pair-conflict',reason:'三天图提示异常回落而一天图给出完整候选，需复核，不自动合计。'};continue
  }
  if(original.kind==='引水估算'&&q.kind==='candidate'&&Number.isInteger(q.start)&&Number.isInteger(q.end))stress.push([Math.abs(e.start-q.start),Math.abs(e.end-q.end)]);
  events[i]={...e,kind:original.kind==='earlyClose'?'earlyClose':'pairedDay',source:'day-overlap',review:true,threeStart:q.start,threeEnd:q.end};
 }
 // A one-day edge can corroborate a visible boundary but cannot fill the other boundary.
 for(const src of day.events.filter(e=>e.kind==='partial')){
  const e=project(src),key=e.start===null?'end':'start';if(!Number.isInteger(e[key]))continue;
  const hits=events.map((q,i)=>({q,i})).filter(({q,i})=>!used.has(i)&&['candidate','partial','earlyClose'].includes(q.kind)&&nearest(q[key],e[key]));
  if(hits.length===1){const {q,i}=hits[0];events[i]={...q,source:'boundary-check',checkedBoundary:{key,index:e[key]}}}
 }
 // A complete three-day candidate with both boundaries visible in the one-day chart
 // but no independently identified match is a disagreement, not a verified estimate.
 for(let i=0;i<events.length;i++){const q=events[i];if(q.kind==='candidate'&&!used.has(i)&&q.source!=='pair-conflict'&&q.start>=offset+2&&q.end<=offset+285)events[i]=conflict(q)}
 const g=multi.meta.geometry,pixels=g&&g.x1-g.x0,resolution=Number.isFinite(pixels)&&pixels>0?Math.max(1,Math.ceil(863/pixels)):1;
 const boundaryStress=stress.length?{startSamples:Math.max(resolution,...stress.map(v=>v[0])),endSamples:Math.max(resolution,...stress.map(v=>v[1])),matches:stress.length}:null;
 events.sort((x,y)=>(x.start??x.peak??x.end??0)-(y.start??y.peak??y.end??0));
 return {...multi,events,meta:{...multi.meta,paired:true,overlapPoints:288,overlapStart:a.start,overlapEnd:a.start+287*STEP,pairQuality:quality,boundaryStress}}
}
function shouldTryGeometry(day,multi){
 const a=day?.meta?.geometry,b=multi?.meta?.geometry;if(!a||!b||!a.width||!b.width)return false;
 let ratio=b.width/a.width;
 return Math.max(Math.abs(a.x0*ratio-b.x0),Math.abs(a.x1*ratio-b.x1))>=1&&Math.abs(a.spacing*ratio-b.spacing)<=b.spacing*.025&&Math.abs(a.origin*ratio-b.origin)<=b.width*.012
}
function chooseGeometry(day,original,alternate){
 if(!alternate||!finiteSeries(day?.series,288)||!finiteSeries(original?.series,864)||!finiteSeries(alternate?.series,864)||original.series.start!==alternate.series.start)return original;
 const offset=(day.series.start-original.series.start)/STEP;if(!Number.isInteger(offset)||offset<0||offset+288>864)return original;
 // Test both halves independently, each curve may not materially worsen.
 const score=(res,k,l,channel)=>mean(day.series[channel].slice(k,l).map((v,i)=>Math.abs(v-res.series[channel][offset+k+i])));
 let gain=0;
 for(const [l,r] of [[0,144],[144,288]]){
  const old=['inner','outer'].map(k=>score(original,l,r,k)),fresh=['inner','outer'].map(k=>score(alternate,l,r,k));
  if(fresh.some((v,i)=>v>old[i]+.002)||fresh[0]+fresh[1]>old[0]+old[1]-.0005)return original;
  gain+=old[0]+old[1]-fresh[0]-fresh[1]
 }
 if(gain<.001)return original;
 try{combine(day,alternate);return alternate}catch(e){return original}
}
return {combine,shouldTryGeometry,chooseGeometry};
});
