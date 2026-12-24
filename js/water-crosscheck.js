/* V3.4.4: read-only comparison of the existing paired estimator and the
 * frozen round-3 research candidate. Never changes A, history, or event kinds.
 * Disagreement is not a measurement of actual error. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterCrosscheck=api})(globalThis,function(root){
'use strict';
const med=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const roundEven=v=>{const l=Math.floor(v),d=v-l;return d===.5?l+(Math.abs(l)%2):Math.round(v)};
const norm=a=>a.map((_,i)=>med([a[Math.max(0,i-1)],a[i],a[Math.min(a.length-1,i+1)]]));
function assess(a,b){
 if(!(Number.isFinite(a)&&Number.isFinite(b)&&a>0&&b>0))return {status:'unavailable',recommendation:'original',difference:null};
 const difference=100*Math.abs(a-b)/Math.max(a,b);
 return {status:difference>15?'conflict':'agree',recommendation:difference>15?'review':'original',difference};
}
function eligible(e){return (e?.kind==='candidate'&&e.source==='three-only')||(e?.kind==='pairedDay'&&e.source==='day-overlap')}
function feature(x,y,s,e){
 const a=norm(x),b=norm(y),h=b.map((v,i)=>v-a[i]);let peak=s;for(let i=s+1;i<=e;i++)if(b[i]>b[peak])peak=i;
 const q=[e-s,peak-s,e-peak,Math.min(s,35),Math.min(863-e,35),a[s],a[e],Math.max(...a.slice(s,e+1))-a[s],Math.max(...h.slice(s,e+1)),h[s],h[e]];
 for(const i of [s,peak,e])for(const k of [-8,-4,-2,0,2,4,8]){const j=i+k,v=clip(j,0,863);q.push(h[v],a[v]-a[i],b[v]-b[i],Number(j!==v))}
 const quiet=a.slice(1).map((v,i)=>v-a[i]).filter((_,i)=>h[i]<-.18),m=quiet.length?med(quiet):0;
 q.push(m,quiet.length?med(quiet.map(v=>Math.abs(v-m))):0);return q;
}
function regress(models,f){return models.map(trees=>mean(trees.map(tree=>{let i=0;while(Array.isArray(tree[i])){const [k,t,l,r]=tree[i];i=Math.fround(f[k])<=t?l:r}return tree[i]})))}
function smooth(a,i){return med(a.slice(Math.max(0,i-1),i+2))}
function head(x,y,i){return (smooth(y,i)-smooth(x,i)+smooth(y,i-1)-smooth(x,i-1))/2}
function density(t,x,y){const vals=t.grid.map(e=>head(x,y,e));return h=>t.mix.reduce((v,w,i)=>v+w*Math.exp(-.5*((h-vals[i])/.055)**2),0)}
function calculate(day,multi,original,R,M,models){
 const x=multi.series.inner,y=multi.series.outer,z=multi.series.estimateInner||x,u=day.series.inner,v=day.series.outer,offset=(day.series.start-multi.series.start)/300000;
 if(!Number.isInteger(offset)||offset<0||offset+288>864||x.length!==864||u.length!==288||!models||multi.meta.relaxedTrace||!original.meta?.research)return new Map();
 const F1=R.pattern(x,y),F2=R.pattern(u,v),pred=[],overlap=[];
 if(F1&&F2)for(const p of R.peaks(y.map((_,i)=>med(y.slice(Math.max(0,i-2),i+3))))){
  const h=R.predict(x,y,z,p,F1.concat(F2));if(!h?.grid)continue;
  let xx=x,yy=y,post=h;
  if(p-35>=offset+2&&p+44<=offset+285){
   xx=x.slice();yy=y.slice();xx.splice(offset,288,...u);yy.splice(offset,288,...v);
   const k=R.predict(xx,yy,z,p,F1.concat(F2));
   if(k&&h.start>=offset+2&&h.end<=offset+285&&k.start>=offset+2&&k.end<=offset+285&&Math.abs(k.start-h.start)<=6&&Math.abs(k.end-h.end)<=8){const a=R.value(u,h.start-offset,h.end-offset),b=R.value(u,k.start-offset,k.end-offset);if(a?.volume>0&&b?.volume>0)overlap.push({p,h,k,amount:(a.volume+b.volume)/2})}
   if(k&&Math.abs(k.start-h.start)<=6&&Math.abs(k.end-h.end)<=8)post=k;else{xx=x;yy=y}
  }
  if(!multi.events.some(e=>e.kind==='candidate'&&p>=e.start-6&&p<=e.end+6&&Math.abs(e.start-h.start)<=18&&Math.abs(e.end-h.end)<=24))continue;
  const hs=head(xx,yy,post.end);if(Math.abs(hs)>.24)continue;pred.push({p,post,h,hs,den:density(post,xx,yy)});
 }
 const result=new Map();
 for(const [i,e] of original.events.entries()){
  if(!['candidate','pairedDay'].includes(e.kind)||!Number.isInteger(e.start)||!Number.isInteger(e.end))continue;
  const a=e.kind==='pairedDay'?(e.researchVolume??e.volume):M.preciseVolume(multi.series,e.start,e.end)?.volume;if(!(a>0))continue;
  const paired=e.kind==='pairedDay',s=paired?e.threeStart:e.start,E=paired?e.threeEnd:e.end;
  let b=a;
  if(e.source!=='pair-conflict'&&Number.isInteger(s)&&Number.isInteger(E)&&(!paired||Number.isFinite(e.researchVolume))){
   const hits=pred.filter(t=>Math.abs(t.h.start-s)<=3&&Math.abs(t.h.end-E)<=4);
   if(hits.length===1){
    const t=hits[0],other=pred.filter(k=>k!==t),hs=other.map(k=>k.hs);
    if(other.length>=2&&med(hs.map(h=>Math.abs(h-med(hs))))<=.075){
     const grid=t.h.grid.filter(j=>Math.abs(j-E)<=4&&j>s&&j<862&&(!paired||j<offset+285&&s>=offset+2));
     const calc=j=>paired?R.value(u,s-offset,j-offset)?.volume:R.value(z,s,j)?.volume,baseDirect=calc(E);
     if(grid.length>=2&&baseDirect>0){
      const amount=grid.map(calc),local=grid.map(j=>t.h.mix[t.h.grid.indexOf(j)]);
      const w=grid.map((j,k)=>amount[k]>0?local[k]*Math.pow(Math.exp(mean(other.map(q=>Math.log(.05+q.den(head(x,y,j)))))),2)/amount[k]:0),total=w.reduce((v,q)=>v+q,0);
      if(total>0){let c=0,j=0;while(j<w.length-1&&(c+=w[j])<total/2)j++;const corrected=a*amount[j]/baseDirect;if(Number.isFinite(corrected)&&corrected>0)b=corrected}
     }
    }
   }
  }
  if(paired&&e.source==='day-overlap'){
   const cand=overlap.filter(k=>k.p>=e.start-10&&k.p<=e.end+10&&Math.abs(k.k.start-e.start)<=12&&Math.abs(k.k.end-e.end)<=18);
   if(cand.length===1)b=(b+cand[0].amount)/2;
  }
  if(e.kind==='candidate'&&e.source==='three-only'&&e.start>=2&&e.start<e.end&&e.end<862&&(e.start<35||e.end-e.start<30)){
   let A=e.start,E0=e.end,selectedEnd=e.end,diff=Infinity;
   for(let j=Math.max(A+1,E0-4);j<=Math.min(861,E0+4);j++){const q=R.value(z,A,j)?.volume;if(q==null)continue;const d=Math.abs(q-b);if(d<diff){diff=d;selectedEnd=j}}
   // E is an interval candidate consistent with the preceding formula estimate.
   
   const [ds,de]=regress(models,feature(x,y,A,selectedEnd)),S=A+roundEven(clip(ds,-4,4)),B=selectedEnd+roundEven(clip(de,-4,4));
   if(S>=2&&S<B&&B<862&&B-S>=4){const q=R.value(z,S,B)?.volume;if(q>0)b=q}
  }
  result.set(i,{a,b,...assess(a,b)});
 }
 return result
}
function attach(day,multi,original,R,M,models=root.WaterCrosscheckModel){
 const result=calculate(day,multi,original,R,M,models);return {...original,events:original.events.map((e,i)=>{
  if(!eligible(e)||!result.has(i)||original.meta.relaxedTrace)return e;
  if(e.kind==='candidate'&&!M.stability(original.series,e)?.consistent)return e;
  if(e.kind==='pairedDay'&&!Number.isFinite(e.researchVolume))return e;
  return {...e,crosscheck:result.get(i)}
 }),meta:{...original.meta,crosscheck:true}};
}
return {assess,eligible,feature,regress,calculate,attach};
});
