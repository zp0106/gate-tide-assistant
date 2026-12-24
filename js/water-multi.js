/* Multi-day and edge candidates. Retrospective reference only; never infers actual gate state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterMulti=api})(globalThis,function(){
'use strict';
const STEP=300000,median=v=>{const a=v.slice().sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2};
const valid=s=>s&&Number.isFinite(s.start)&&[288,864].includes(s.inner?.length)&&s.outer?.length===s.inner.length&&[...s.inner,...s.outer].every(v=>Number.isFinite(v)&&v>=0&&v<=30);
const smooth=(a,w=3)=>a.map((_,i)=>median(a.slice(Math.max(0,i-Math.floor(w/2)),Math.min(a.length,i+Math.floor(w/2)+1))));
const max=a=>Math.max(...a),min=a=>Math.min(...a);
function scan(s){if(!valid(s))return [];const a=smooth(s.inner),b=smooth(s.outer),z=b.map((v,i)=>v-a[i]),q=z.slice(),n=a.length,out=[];
 for(let i=1;i<n-1;){if(q[i]<=0&&q[i-1]>0){let j=i;while(j<n&&q[j]<=0)j++;if(j<n&&j-i<=5&&min(q.slice(i,j))>=-.055)q.fill(.001,i,j);i=j}else i++}
 for(let i=0;i<n;){if(q[i]<=0){i++;continue}let l=i;while(i<n&&q[i]>0)i++;const r=i-1,clipLeft=l===0,clipRight=i===n,env=Math.max(0,l-6);
  if(r-l<(clipLeft||clipRight?2:5)||max(z.slice(l,r+1))<.035)continue;
  const rise=(()=>{for(let k=env;k<=Math.max(env,r-4);k++)if(a[Math.min(n-1,k+6)]-a[k]>=.07&&a[Math.min(n-1,k+3)]-a[k]>=.015)return k;return -1})();
  const span=max(a.slice(l,r+1))-min(a.slice(env,Math.min(r+1,l+2)));
  if(clipLeft){if(r-l<4||max(a.slice(l,r+1))-min(a.slice(l,r+1))<.07)continue}
  else if(rise<0||span<(clipRight?.045:.11))continue;
  const start=clipLeft?null:rise;
  let end=null;if(!clipRight){let e=i;for(let k=i;k<Math.min(n-2,i+10);k++)if(max(z.slice(k,k+3))<=-.025){e=k;break}end=Math.round((i+e)/2)}
  // Boundaries come only from visible curve. Neither partial nor no-response has volume.
  out.push({kind:clipLeft||clipRight?'partial':'candidate',start,end,peak:null,review:true,window:[l,r],reason:clipLeft?'截图缺少开头':clipRight?'截图缺少结尾':'三天图边界低分辨率，待核对'});
 }
 return out
}
function peaks(s){const a=smooth(s.outer,5),n=a.length,list=[];for(let i=6;i<n-6;i++){if(a[i]<max(a.slice(i-6,i+7)))continue;const prominence=a[i]-Math.max(min(a.slice(Math.max(0,i-50),i+1)),min(a.slice(i,Math.min(n,i+50))));if(prominence>.20)list.push(i)}let out=[];for(const i of list.sort((x,y)=>a[y]-a[x]))if(out.every(j=>Math.abs(i-j)>65))out.push(i);return out.sort((x,y)=>x-y)}
function earlyRecession(s,event){
 if(!valid(s)||event.start===null||!Number.isInteger(event.start))return null;
 const a=smooth(s.inner),b=smooth(s.outer),n=a.length,start=event.start,r=event.end??n-1;
 for(let i=start+8;i<Math.min(r-3,n-5);i++){const j=i+4,redDrop=a[i]-a[j],outerDrop=b[i]-b[j],head=min(b.slice(i,j+1).map((v,k)=>v-a[i+k]));
  if(redDrop<.13||outerDrop>.06||head<.06||redDrop-outerDrop<.10||a.slice(i,j).filter((v,k)=>v-a[i+k+1]>.012).length<3||a[i]-min(a.slice(Math.max(0,start-4),i+1))<.13)continue;
  let peak=i;for(let k=Math.max(start,i-4);k<=i;k++)if(a[k]>a[peak])peak=k;
  return {...event,kind:'earlyClose',end:peak,review:true,originalEnd:event.end,earlyEvidence:{redDrop,outerDrop,head,observedUntil:j},reason:'疑似提前关闸或其他异常回落；内河明显下降而外江仍高，曲线不能证明闸门动作。'}
 }return null
}
function classify(s){if(!valid(s))return [];const a=smooth(s.inner),out=scan(s).map(e=>earlyRecession(s,e)||e),used=new Set();
 for(const p of peaks(s)){let hit=out.filter(e=>e.window&&!used.has(e)&&p>=e.window[0]-10&&p<=e.window[1]+10).sort((x,y)=>Math.abs(p-(x.window[0]+x.window[1])/2)-Math.abs(p-(y.window[0]+y.window[1])/2))[0];if(hit){hit.peak=p;used.add(hit);continue}
  const l=Math.max(0,p-35),r=Math.min(a.length-1,p+35),prior=median(a.slice(Math.max(0,p-50),Math.max(1,p-28))),rise=max(a.slice(l,r+1))-prior;const flat=rise<.08;
  out.push({kind:flat?'noResponse':'unclear',start:null,end:null,peak:p,review:true,riverPeak:s.outer[p],innerAtPeak:s.inner[p],rise,reason:flat?'内河无明显上涨；不能证明实际闸门状态，不计引水量。':'走势不清楚，不能可靠确定引水边界。'})
 }
 return out.sort((a,b)=>(a.peak??a.start??a.end??0)-(b.peak??b.start??b.end??0))
}
// Reconcile independent day candidates. A strong observed early recession
// must not be discarded merely because the ordinary crossing window overlaps it.
function reconcileDay(s,primary,classified){
 if(!valid(s)||s.inner.length!==288)return [];
 const matched=new Set();
 let events=primary.map(d=>{
  const hits=classified.filter(e=>e.kind==='earlyClose'&&e.earlyEvidence&&Math.abs(e.start-d.start)<=6&&e.end>=d.start+6&&e.end<=d.end-3&&(!Number.isInteger(s.edgeOverlapStart)||e.earlyEvidence.observedUntil<s.edgeOverlapStart-1));
  if(hits.length!==1)return d;
  const e=hits[0];matched.add(e);
  return {...e,start:d.start,originalEnd:d.end,review:true,confirmed:false};
 });
 const extra=classified.filter(e=>['partial','noResponse','earlyClose'].includes(e.kind)&&!matched.has(e)).filter(e=>!primary.some(d=>(e.kind==='partial'||e.kind==='earlyClose')&&(e.end===null?d.end>=e.start:d.start<=e.end&&d.end>=e.start)||e.kind==='noResponse'&&e.peak>=d.start&&e.peak<=d.end));
 events=[...events,...extra];
 if(Number.isInteger(s.edgeOverlapStart))events=events.filter(e=>!Number.isInteger(e.start)||e.start<s.edgeOverlapStart-1).map(e=>{
  if(!Number.isInteger(e.end)||e.end<s.edgeOverlapStart-1&&!(e.earlyEvidence?.observedUntil>=s.edgeOverlapStart-1))return e;
  return {kind:'partial',start:e.start??null,end:null,peak:e.peak??null,review:true,reason:'右端曲线重叠，关闸时间缺少独立证据'};
 });
 return events.sort((a,b)=>(a.start??a.peak??a.end)-(b.start??b.peak??b.end));
}
function edges(s){return scan(s).filter(x=>x.kind==='partial')}
function matchHistory(e,s,history){if(e.start===null||e.end===null||!Array.isArray(history))return null;const start=s.start+e.start*STEP,end=s.start+e.end*STEP;
 const hits=history.filter(r=>r&&r.kind==='引水估算'&&r.confirmed&&r.version!=='3.4.0-three-day'&&r.source!=='three-day'&&Number.isFinite(r.volume)&&r.volume>0&&Math.abs(r.start-start)<=30*60000&&Math.abs(r.end-end)<=30*60000);return hits.length===1?hits[0]:null}
// Preserve digitized subpixel precision throughout the calculation. Format
// levels only for display; never change the formula or stable one-day path.
function preciseVolume(s,i,j){if(!valid(s)||s.inner.length!==864||!Number.isInteger(i)||!Number.isInteger(j)||i<2||j>=s.inner.length-2||j<=i)return null;const a=s.estimateInner||s.inner;if(a.length!==864||!a.every(v=>Number.isFinite(v)&&v>=0&&v<=30))return null;const p=a.slice(i-2,i+1),z=a.slice(i,j+1),low=(median(p)+p.reduce((v,x)=>v+x,0)/p.length)/2,high=(max(smooth(z,3))+max(smooth(z,5)))/2,difference=high-low;if(difference<=0||high<=0)return null;const hours=(j-i)*STEP/3600000,flow=7.91*difference**.492*high**1.7,volume=flow*hours*.36;return {hours,high,low,difference,flow,volume}}
function preview(s,i,j){if(!valid(s)||s.inner.length!==864||!Number.isInteger(i)||!Number.isInteger(j)||i<2||j>=s.inner.length-2||j<=i)return null;const a=s.inner,round=x=>Math.round(x*100)/100,low=round(median(a.slice(i-2,i+1))),high=round(max(smooth(a.slice(i,j+1)))),difference=round(high-low);if(difference<.11||high<=0)return null;if(s.estimateInner){const q=preciseVolume(s,i,j);return q&&q.difference>=.11-1e-9?q:null}const hours=(j-i)*STEP/3600000,flow=7.91*difference**.492*high**1.7,volume=flow*hours*.36;return {hours,high,low,difference,flow,volume}}
// Early-closure reference volume reuses the existing preview formula; no new boundary inference.
function trialForEarly(s,e,meta={}){if(e?.kind!=='earlyClose'||e.source==='pair-conflict'||meta.relaxedTrace||!Number.isInteger(e.start)||!Number.isInteger(e.end))return null;return preview(s,e.start,e.end)}
// Repeatability diagnostic only. Agreement under small pixel/time perturbations
// does not establish actual gate times or real water-volume accuracy.
function stability(s,e){
 if(!valid(s)||s.inner.length!==864||e?.kind!=='candidate'||!Number.isInteger(e.start)||!Number.isInteger(e.end))return null;
 const shift=(a,d)=>a.map((_,i)=>{const x=Math.max(0,Math.min(a.length-1,i+d)),l=Math.floor(x),r=Math.min(a.length-1,l+1);return a[l]+(a[r]-a[l])*(x-l)});
 const variants=[[0,0],[-.65,-.65],[.65,.65],[-.45,.35],[.45,-.35]],starts=[],ends=[],amounts=[];
 for(const [u,v] of variants){const t={...s,inner:shift(s.inner,u),outer:shift(s.outer,v)};
  const hits=scan(t).filter(q=>q.kind==='candidate'&&Math.abs(q.start-e.start)<=6&&Math.abs(q.end-e.end)<=6&&!earlyRecession(t,q));
  if(hits.length!==1)continue;const q=hits[0],calc=preview(s,q.start,q.end);if(!calc)continue;starts.push(q.start);ends.push(q.end);amounts.push(calc.volume)
 }
 const spread=amounts.length?(max(amounts)-min(amounts))/Math.max(.001,median(amounts))*100:Infinity;
 return {consistent:starts.length===variants.length&&max(starts)-min(starts)<=2&&max(ends)-min(ends)<=2&&spread<=8,votes:starts.length,scenarios:variants.length,spread}
}
function sensitivity(s,e){
 if(!valid(s)||s.inner.length!==864||e?.kind!=='candidate'||!Number.isInteger(e.start)||!Number.isInteger(e.end))return null;
 const values=[];for(let i=e.start-1;i<=e.start+1;i++)for(let j=e.end-1;j<=e.end+1;j++){const q=preview(s,i,j);if(!q)return null;values.push(q.volume)}
 return {low:min(values),high:max(values),minutes:5,scenarios:values.length}
}
// Apply the observed overlap discrepancy and chart resolution as a stress test
// to every other tide. This is not a statistical error bound or time correction.
function pairedSensitivity(s,e,stress){
 if(!valid(s)||s.inner.length!==864||e?.kind!=='candidate'||e.source==='pair-conflict'||!stress)return null;
 let u=stress.startSamples,v=stress.endSamples;
 if(!Number.isInteger(u)||!Number.isInteger(v)||u<1||v<1||u>12||v>12)return null;
 // Only a near-identical independently visible boundary may narrow the
 // corresponding stress scenario; do not transfer this to its opposite edge.
 let checkedBoundary=null;const c=e.checkedBoundary;
 if(e.source==='boundary-check'&&c&&['start','end'].includes(c.key)&&Number.isInteger(c.index)&&Math.abs(c.index-e[c.key])<=1){
  const k=Math.abs(c.index-e[c.key])+1;if(c.key==='start')u=Math.min(u,k);else v=Math.min(v,k);checkedBoundary=c.key
 }
 const nominal=preview(s,e.start,e.end);if(!nominal)return null;
 const values=[];for(let i=e.start-u;i<=e.start+u;i++)for(let j=e.end-v;j<=e.end+v;j++){const q=preview(s,i,j);if(!q)return null;values.push(q.volume)}
 const low=min(values),high=max(values),spread=(high-low)/nominal.volume*100;
 if(spread>20)return null;
 return {low,high,startMinutes:u*5,endMinutes:v*5,spread,scenarios:values.length,checkedBoundary}
}
return {reconcileDay,preciseVolume,trialForEarly,pairedSensitivity,valid,classify,edges,matchHistory,preview,earlyRecession,sensitivity,stability,STEP,peaks};
});
