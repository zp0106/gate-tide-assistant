/* V3.5.2: retrospective estimates only. Historical tide time is a weak
 * start-time prior, not an observed gate operation. A/B and current curves
 * must support a bounded adjustment; preserve close, unknowns and warnings. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterFusion=api})(globalThis,function(){
'use strict';
const STEP=300000,finite=Number.isFinite,integer=Number.isInteger;
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
const positive=v=>finite(v)&&v>0;
function choose(s,a,b,estimate,T){
 const x=s?.inner,y=s?.outer,n=x?.length||0;
 if(!s||!finite(s.start)||!x||!y||x.length!==y.length||!['引水估算','earlyClose','candidate','pairedDay'].includes(a?.kind)||!integer(a.start)||!integer(a.end)||a.start<3||a.end>=n-2||a.end-a.start<6||!positive(a.volume)||!positive(b?.volume)||a.source==='pair-conflict'||(integer(s.edgeOverlapStart)&&a.end>=s.edgeOverlapStart-1))return null;
 if(Math.abs(a.volume-b.volume)/Math.max(a.volume,b.volume)>.15)return null;
 const ra=T.nearest(s.start+a.start*STEP);
 if(!ra||Math.abs(ra.minutes)>20||Math.abs(ra.minutes)<5)return null;
 // Only consider points supported by the second boundary, or (for three-day
 // volume-only B) points whose recalculated amount moves toward B.
 const bound=integer(b.start);
 if(bound&&(Math.abs(b.start-a.start)>3||b.start===a.start))return null;
 const candidates=[];
 for(let i=a.start-2;i<=a.start+2;i++){
  if(i===a.start||i<3||a.end-i<6||i+4>=n||bound&&(i<Math.min(a.start,b.start)||i>Math.max(a.start,b.start)))continue;
  const r=T.nearest(s.start+i*STEP);
  if(!r||r.ref.stamp!==ra.ref.stamp||Math.abs(r.minutes)>10||Math.abs(ra.minutes)-Math.abs(r.minutes)<5)continue;
  const head=mean([0,1,2].map(k=>y[i+k]-x[i+k]));
  const rise=mean(x.slice(i+2,i+5))-mean(x.slice(i-2,i+1));
  const outerRise=mean(y.slice(i+2,i+5))-mean(y.slice(i-2,i+1));
  if(!(head>.015&&rise>.012&&outerRise>-.005))continue;
  const v=estimate(i,a.end);
  if(!positive(v?.volume)||Math.abs(v.volume-a.volume)/a.volume>.12||Math.abs(v.volume-b.volume)>=Math.abs(a.volume-b.volume)-1e-8)continue;
  const lo=Math.min(a.volume,b.volume),hi=Math.max(a.volume,b.volume);
  if(v.volume<lo-1e-8||v.volume>hi+1e-8)continue;
  candidates.push({...v,start:i,end:a.end,score:Math.abs(r.minutes)/45+Math.abs(v.volume-b.volume)/Math.max(a.volume,b.volume)+Math.abs(i-a.start)*.025});
 }
 candidates.sort((p,q)=>p.score-q.score||Math.abs(p.start-a.start)-Math.abs(q.start-a.start));
 if(!candidates.length)return null;
 const {score,...v}=candidates[0];return v;
}
function day(result,check,H,T){
 if(!check?.checks)return result;
 const s=result.series;
 return {...result,events:result.events.map((e,i)=>{
  const c=check.checks[i];if(!c?.a||!c.b||c.status==='unavailable'||c.endMinutes>15)return e;
  const q=choose(s,{...e,volume:c.a.volume},c.b,(i,j)=>H.estimate(s,i,j),T);
  return q?{...e,...q,review:true}:e;
 })};
}
function pair(result,dayResult,dayCheck,H,M,T,R){
 if(!result.meta?.paired||result.meta.relaxedTrace)return result;
 const s=result.series,d=dayResult.series,offset=(d.start-s.start)/STEP;
 if(!integer(offset))return result;
 const events=result.events.map(e=>{
  if(e.source==='pair-conflict')return e;
  if(['day-overlap','day-only'].includes(e.source)&&['pairedDay','earlyClose'].includes(e.kind)){
   const k=dayResult.events.findIndex(v=>v.start+offset===e.start&&v.end+offset===e.end),c=dayCheck?.checks[k];
   if(k<0||!c?.a||!c.b||c.endMinutes>15)return e;
   const local={...dayResult.events[k],volume:c.a.volume};
   const q=choose(d,local,c.b,(i,j)=>H.estimate(d,i,j),T);
   let revised=e;
   // On overlap, the independently calculated three-day A/B volumes can
   // also constrain a small correction of the three-day start candidate.
   if(e.kind==='pairedDay'&&e.crosscheck?.status==='agree'&&integer(e.threeStart)&&integer(e.threeEnd)&&positive(e.researchVolume)&&R?.value){
    const t={...e,start:e.threeStart-offset,end:e.threeEnd-offset,volume:e.researchVolume};
    const f=choose(d,t,{volume:e.crosscheck.b},(i,j)=>R.value(d.inner,i,j),T);
    if(f)revised={...e,researchVolume:f.volume};
   }
   if(!q)return revised;
   // Use the high-resolution day image for primary paired-day volume.
   // The separately fused three-day reference remains its own estimate.
   return {...revised,...q,start:q.start+offset,end:q.end+offset,review:true};
  }
  if(e.kind!=='candidate'||e.source!=='three-only'||!e.crosscheck||e.crosscheck.status==='conflict')return e;
  const A=M.preciseVolume(s,e.start,e.end);
  if(!A||!M.stability(s,e)?.consistent||!M.pairedSensitivity(s,e,result.meta.boundaryStress))return e;
  const q=choose(s,{...e,volume:A.volume},{volume:e.crosscheck.b},(i,j)=>M.preciseVolume(s,i,j),T);
  if(!q)return e;
  const out={...e,start:q.start,end:q.end,review:true};
  if(!M.stability(s,out)?.consistent||!M.pairedSensitivity(s,out,result.meta.boundaryStress))return e;
  return out;
 });
 return {...result,events};
}
return {choose,day,pair};
});
