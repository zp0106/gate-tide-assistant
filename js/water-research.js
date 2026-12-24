/* V3.4.1 paired reference estimator. Synthetic-trained, not operational.
 * Inference is entirely local; no images or history leave the browser. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterResearch=api})(globalThis,function(root){
'use strict';
const names=['start','close','short','longStart','long','presence'];
let loading;
function load(){
 if(names.every(n=>root.WaterResearchModels?.[n]))return Promise.resolve();
 if(!loading)loading=Promise.all(names.map(n=>new Promise((resolve,reject)=>{
  if(root.WaterResearchModels?.[n])return resolve();
  const s=document.createElement('script');s.src='./js/water-model-'+n+'.js';s.onload=resolve;s.onerror=()=>reject(Error('测试估算组件未加载'));document.head.append(s)
 }))).catch(e=>{loading=null;throw e});
 return loading
}
const seq=(a,b,s=1)=>Array.from({length:Math.max(0,Math.ceil((b-a)/s))},(_,i)=>a+i*s);
const min=a=>Math.min(...a),max=a=>Math.max(...a),sum=a=>a.reduce((s,v)=>s+v,0),mean=a=>sum(a)/a.length;
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),argmax=a=>a.indexOf(max(a));
const median=a=>{const b=a.slice().sort((x,y)=>x-y),n=b.length;return n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2};
const medFilter=(a,w)=>a.map((_,i)=>median(seq(i-(w>>1),i+(w>>1)+1).map(k=>a[clip(k,0,a.length-1)])));
const gk=seq(-4,5).map(i=>Math.exp(-i*i/2)),gs=sum(gk);
function gauss(a){return a.map((_,i)=>gk.reduce((s,w,k)=>{let j=i+k-4;if(j<0)j=-j-1;if(j>=a.length)j=2*a.length-j-1;return s+w*a[j]},0)/gs)}
function model(name,f,prob=false){
 const m=root.WaterResearchModels?.[name];if(!m||f.length!==m[2])throw Error('测试模型输入不一致');
 let v=m[0];for(const t of m[1]){let n=t[0];while(Array.isArray(n)){const x=Math.fround(f[n[0]]);n=t[Number.isNaN(x)?(n[4]?n[2]:n[3]):x<=n[1]?n[2]:n[3]]}v+=n}
 return prob?1/(1+Math.exp(-v)):v
}
function peaks(a){
 const base=[];for(let i=1;i<a.length-1;i++){
  if(a[i]<=a[i-1])continue;let j=i;while(j+1<a.length&&a[j+1]===a[i])j++;
  if(j+1<a.length&&a[j]>a[j+1])base.push(Math.floor((i+j)/2));i=j
 }
 const selected=[];for(const i of base.slice().sort((i,j)=>a[j]-a[i]||j-i))if(selected.every(j=>Math.abs(j-i)>=65))selected.push(i);
 return selected.filter(i=>{let l=i,r=i;while(l>0&&a[l-1]<=a[i])l--;while(r<a.length-1&&a[r+1]<=a[i])r++;return a[i]-Math.max(min(a.slice(l,i+1)),min(a.slice(i,r+1)))>=.18}).sort((a,b)=>a-b)
}
function pattern(x,y){
 const a=medFilter(x,3),b=medFilter(y,3),h=medFilter(y.map((v,i)=>v-x[i]),3),rows=[];
 for(const p of peaks(b)){if(p<18||p+28>=x.length)continue;let r=[];for(const j of seq(-12,27,2)){const i=p+j;r.push(h[i],a[i]-a[p-18],a[i+2]-a[i],a[i]-a[i-2],b[i+2]-b[i])}rows.push(r)}
 return rows.length?rows[0].map((_,i)=>median(rows.map(r=>r[i]))):null
}
function peakFeatures(x,y,p){
 if(p<=35||p+40>=x.length-1)return null;
 const a=medFilter(x,3),b=medFilter(y,3),h=b.map((v,i)=>v-a[i]),A=a.slice(p-35,p+41),B=b.slice(p-35,p+41),H=h.slice(p-35,p+41),base=median(A.slice(0,8)),aa=A.map(v=>v-base),bb=B.map(v=>v-base),f=[min(aa),max(aa),min(bb),max(bb),max(H),min(H),argmax(aa),argmax(H)];
 for(const step of [1,2,4])for(const ar of [aa,bb,H])f.push(...ar.filter((_,i)=>i%step===0));
 const d=a.slice(1).map((v,i)=>v-a[i]).filter((_,i)=>h[i]<-.18),m=d.length?median(d):0;f.push(m,d.length?median(d.map(v=>Math.abs(v-m))):0);return f
}
function compact(x,y,p,F){
 const a=medFilter(x,3),b=medFilter(y,3),h=b.map((v,i)=>v-a[i]),ix=seq(-12,29,2).map(i=>p+i),f=[];
 for(const k of [i=>h[i],i=>a[i]-a[p-15],i=>a[i+2]-a[i],i=>b[i+2]-b[i]])f.push(...ix.map(k));
 for(const off of [0,2])for(const j of [0,100])f.push(...seq(off,100,5).map(i=>F[j+i]));return f
}
function closeFeatures(x,y,p,F){
 const a=gauss(x),b=gauss(y),h=b.map((v,i)=>v-a[i]),mh=max(h.slice(p-15,p+15)),glob=[...seq(0,100,10).map(i=>F[i]),...seq(100,200,10).map(i=>F[i])];
 return seq(-7,37).map(t=>{let i=p+t,f=[t,h[i],a[i]-a[p-15],b[i]-b[p],mh];for(const k of [1,2,4,7])f.push(h[i-k],h[i+k],a[i]-a[i-k],a[i+k]-a[i],b[i]-b[i-k],b[i+k]-b[i]);return f.concat(glob)})
}
function isotonic(v){const bins=[];for(const x of v){bins.push([x,1]);while(bins.length>=2&&bins[bins.length-2][0]<bins[bins.length-1][0]){const b=bins.pop(),a=bins.pop();bins.push([(a[0]*a[1]+b[0]*b[1])/(a[1]+b[1]),a[1]+b[1]])}}return bins.flatMap(b=>Array(b[1]).fill(b[0]))}
function masses(p){const q=[1,...p,0];return q.slice(1).map((v,i)=>Math.max(0,q[i]-v))}
function weightedMedian(v,w){let ix=seq(0,v.length).sort((a,b)=>v[a]-v[b]),t=sum(w)/2,s=0;for(const i of ix){s+=w[i];if(s>=t)return v[i]}return v[ix[ix.length-1]]}
function value(a,s,e){if(s<2||e>=a.length-2||e<=s)return null;const p=a.slice(s-2,s+1),z=a.slice(s,e+1),hi=(max(z.map((_,i)=>median(z.slice(Math.max(0,i-1),i+2))))+max(z.map((_,i)=>median(z.slice(Math.max(0,i-2),i+3)))))/2,lo=(median(p)+mean(p))/2,d=Math.max(0,hi-lo),hours=(e-s)*5/60,flow=7.91*d**.492*hi**1.7;return {low:lo,high:hi,difference:d,hours,flow,volume:flow*hours*.36}}
function predict(x,y,z,p,F){
 const fe=peakFeatures(x,y,p);if(!fe||p+44>=864||p<35)return null;
 const f=fe.concat(F),fs=compact(x,y,p,F),bf=closeFeatures(x,y,p,F),base=bf.map(v=>model('close',v,true));for(let i=1;i<base.length;i++)base[i]=Math.min(base[i],base[i-1]);
 const bp=masses(base),be=seq(p-7,p+38),duration=(name,T)=>{const probs=isotonic(T.map(t=>model(name,[t,...fs],true)));return {D:[...T,T[T.length-1]+1],w:masses(probs)}};
 let {D,w}=duration('long',seq(4,82)),d=dot(D,w)/Math.max(sum(w),1e-8),op='longStart';
 if(d<30){({D,w}=duration('short',seq(4,57)));op='start'}
 const A=Math.round(p+model(op,f)),ends=D.map(v=>A+v);
 if(A<2)return null;let grid=seq(Math.max(A+1,Math.min(ends[0],be[0])),Math.min(861,Math.max(ends[ends.length-1],be[be.length-1]))+1);
 if(!grid.length)return null;const w1=grid.map(v=>ends.includes(v)?w[ends.indexOf(v)]:0),w2=grid.map(v=>be.includes(v)?bp[be.indexOf(v)]:0),s1=sum(w1),s2=sum(w2);if(!s1||!s2)return null;
 const amt=grid.map(e=>value(z,A,e)?.volume||0),mix=w1.map((v,i)=>(v/s1+w2[i]/s2)/2),wt=mix.map((v,i)=>amt[i]>0?v/amt[i]:0),target=sum(wt)>0?weightedMedian(amt,wt):value(z,A,weightedMedian(grid,mix))?.volume||0;
 let E=grid[0];for(const i of grid)if(Math.abs(amt[i-grid[0]]-target)<Math.abs(amt[E-grid[0]]-target))E=i;
 return E>A?{peak:p,start:A,end:E,grid,mix,amt,presence:fe[1]>=.09&&fe[4]>=.10?model('presence',fe,true):0}:null
}
function refine(day,multi,protectedDay=[]){
 const x=multi.series.inner,y=multi.series.outer,z=multi.series.estimateInner||x,u=day.series.inner,v=day.series.outer,offset=(day.series.start-multi.series.start)/300000;
 if(!Number.isInteger(offset)||offset<0||offset+288>864||multi.meta.relaxedTrace)return {multi,highres:new Map(),applied:false};
 const F1=pattern(x,y),F2=pattern(u,v);if(!F1||!F2)return {multi,highres:new Map(),applied:false};
 const F=F1.concat(F2),cs=[],highres=new Map();
 for(const p of peaks(medFilter(y,5))){
  const c=predict(x,y,z,p,F);if(!c)continue;cs.push(c);
  if(p-35>=offset+2&&p+44<=offset+285){const xh=x.slice(),yh=y.slice();xh.splice(offset,288,...u);yh.splice(offset,288,...v);const h=predict(xh,yh,z,p,F);if(h&&h.start>=offset+2&&h.end<=offset+285)highres.set(c.start+':'+c.end,h)}
 }
 const raw=multi.events,classified=raw.map(e=>{
  if(e.kind!=='unclear'||!Number.isInteger(e.peak))return e;
  const hits=cs.filter(c=>Math.abs(c.peak-e.peak)<=6&&c.presence>=.98);if(hits.length!==1)return e;
  const c=hits[0];if(c.start<2||c.end>861||c.end-c.start<5||protectedDay.some(v=>Math.max(v.start,c.start)<Math.min(v.end,c.end))||raw.some(v=>v.kind!=='unclear'&&Number.isInteger(v.start)&&Number.isInteger(v.end)&&Math.max(v.start,c.start)<Math.min(v.end,c.end)))return e;
  return {...e,kind:'candidate',start:c.start,end:c.end,review:true,researchRecovered:true,reason:'辅助识别疑似引水，待复核'}
 });
 const events=classified.map(e=>{
  if(e.kind!=='candidate')return e;
  const hits=cs.filter(c=>c.peak>=e.start-6&&c.peak<=e.end+6&&Math.abs(c.start-e.start)<=18&&Math.abs(c.end-e.end)<=24);if(hits.length!==1)return e;
  const c=hits[0],protectedMatch=protectedDay.find(o=>o.threeStart===e.start&&o.threeEnd===e.end);
  if(protectedMatch&&(Math.abs(c.start-protectedMatch.start)>9||Math.abs(c.end-protectedMatch.end)>9))return e;
  return {...e,start:c.start,end:c.end,research:true}
 });
 return {multi:{...multi,events},highres,applied:true}
}
function combine(day,multi,P){
 // Original pair validation must succeed first. Never override conflicts or edge/early warnings.
 const original=P.combine(day,multi),protectedDay=original.events.filter(e=>e.kind==='pairedDay'&&e.source==='day-overlap'),r=refine(day,multi,protectedDay);if(!r.applied)return original;const paired=P.combine(day,r.multi);if(protectedDay.some(e=>!paired.events.some(q=>q.kind==='pairedDay'&&q.start===e.start&&q.end===e.end)))return original;const offset=(day.series.start-multi.series.start)/300000;
 const events=paired.events.map(e=>{
  if(e.kind!=='pairedDay'||e.source!=='day-overlap'||!Number.isInteger(e.threeStart)||!Number.isInteger(e.threeEnd))return e;
  const s=e.threeStart,t=e.threeEnd;if(s<offset+2||t>offset+285||t<=s)return e;
  const q=value(day.series.inner,s-offset,t-offset);if(!q||q.volume<=0)return e;
  const h=r.highres.get(s+':'+t);let amount=q.volume;
  if(h&&Math.abs(h.start-s)<=6&&Math.abs(h.end-t)<=8){const k=value(day.series.inner,h.start-offset,h.end-offset);if(k&&k.volume>0)amount=(amount+k.volume)/2}
  return {...e,researchVolume:amount,research:true}
 });
 return {...paired,events,meta:{...paired.meta,research:true}}
}
return {load,combine,refine,model,peaks,pattern,peakFeatures,compact,closeFeatures,predict,value}
});
