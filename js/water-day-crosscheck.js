/* V3.5.0 research candidate: formal patched one-day algorithm A, independently
 * fitted boundary-residual candidate B. Neither result is an actual gate record. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterDayCrosscheck=api})(globalThis,function(root){
'use strict';
function med(a){const z=a.slice().sort((a,b)=>a-b);return (z[(z.length-1)>>1]+z[z.length>>1])/2}
function features(s,e,raw){
 const x=s.inner,y=s.outer,h=y.map((v,i)=>v-x[i]),S=e.start,E=e.end,p=[E-S,x[S],x[E],Math.max(...x.slice(S,E+1))-x[S],h[S],h[E],e.kind==='earlyClose'?1:0,S,287-E];
 for(const i of [S,E])for(const k of [-8,-4,-2,-1,0,1,2,4,8]){let j=Math.max(0,Math.min(287,i+k));p.push(h[j],x[j]-x[i],y[j]-y[i]);}
 const f=raw?.alternatives?.at(-1);p.push(f?f.start-S:0,f?f.end-E:0,raw?.uncertainty||0,raw?.changes?.length||0);
 const quiet=h.slice(0,-1).map((v,i)=>v<-.15?x[i+1]-x[i]:null).filter(v=>v!==null),m=quiet.length?med(quiet):0;p.push(m,quiet.length?med(quiet.map(v=>Math.abs(v-m))):0);
 return p
}
function regress(m,f){return m.trees.reduce((y,t)=>{let j=0;while(Array.isArray(t[j])){const [k,x,l,r]=t[j];j=Math.fround(f[k])<=x?l:r;}return y+t[j]},m.base)}
function roundEven(v){let n=Math.floor(v);return v-n===.5?n+Math.abs(n%2):Math.round(v)}
function predict(s,e,raw,models,H){const f=features(s,e,raw),[ds,de]=models.map(m=>regress(m,f)),weak=Math.max(...f.slice(9,63).filter((_,i)=>i%3===0))<0.09419525157817814||f[5]>0.01268585665954175,cs=e.kind==='earlyClose'?1:weak?1:6,ce=e.kind==='earlyClose'?1:weak?3:9,S=e.start+roundEven(Math.max(-cs,Math.min(cs,ds))),E=e.end+roundEven(Math.max(-ce,Math.min(ce,de)));if(S<1||E>=287||E-S<5||Number.isInteger(s.edgeOverlapStart)&&(S>=s.edgeOverlapStart-1||E>=s.edgeOverlapStart-1)||e.kind==='earlyClose'&&Number.isInteger(e.earlyEvidence?.observedUntil)&&E>=e.earlyEvidence.observedUntil)return null;const v=H.estimate(s,S,E);return v?{start:S,end:E,volume:v.volume,ds,de}:null}

function compare(result,H,M,models=root.WaterDayCrosscheckModel){
 if(result?.meta?.days!==1||!H.validSeries(result.series)||!Array.isArray(models)||models.length!==2)return null;
 const s=result.series,raw=H.detect(s),events=result.events||[];
 const checks=events.map(e=>{
  if(!['引水估算','earlyClose'].includes(e.kind)||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<1||e.end>=287||e.end<=e.start||Number.isInteger(s.edgeOverlapStart)&&e.end>=s.edgeOverlapStart-1)return {status:'unavailable',reason:'潮次缺少完整独立边界'};
  const calc=H.estimate(s,e.start,e.end);if(!calc)return {status:'unavailable',reason:'原公式试算证据不足'};
  const hits=raw.filter(q=>Math.abs(q.start-e.start)<=6&&q.end>=e.end-6);
  const x={start:e.start,end:e.end,volume:calc.volume,early:e.kind==='earlyClose'};
  const b=predict(s,e,hits.length===1?hits[0]:null,models,H);
  if(!b)return {status:'unavailable',reason:'B候选超出完整截图或可信时间边界',a:x};
  const y={...b,early:e.kind==='earlyClose'};
  const startMinutes=Math.abs(x.start-y.start)*5,endMinutes=Math.abs(x.end-y.end)*5,difference=100*Math.abs(x.volume-y.volume)/Math.max(x.volume,y.volume);
  return {status:startMinutes>10||endMinutes>10||difference>15?'conflict':'agree',a:x,b:y,startMinutes,endMinutes,difference,typeConflict:false};
 });
 return {checks,unmatched:0};
}
return {compare,features,regress,predict};
});
