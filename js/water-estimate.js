/* Retrospective experimental estimates only. No gate commands or measured discharge. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterEstimate=api})(globalThis,function(){
'use strict';
const N=288,STEP=300000,VERSION='3.4.0';
const median=x=>{const q=x.slice().sort((a,b)=>a-b);return q.length%2?q[(q.length-1)/2]:(q[q.length/2-1]+q[q.length/2])/2};
const round2=x=>Math.round(x*100)/100;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const validSeries=s=>s&&Number.isFinite(s.start)&&['inner','outer'].every(k=>Array.isArray(s[k])&&s[k].length===N&&s[k].every(x=>finite(x)&&x>=0&&x<=30));
function sm(a,i){return median(a.slice(Math.max(0,i-1),Math.min(a.length,i+2)))}
function estimate(s,i,j){if(!validSeries(s)||!Number.isInteger(i)||!Number.isInteger(j)||i<0||j>=N||j-i<1)return null;let a=s.inner,low=round2(median(a.slice(Math.max(0,i-2),i+1))),high=round2(Math.max(...Array.from({length:j-i+1},(_,k)=>sm(a,i+k))));let d=round2(high-low);if(!(d>0&&high>0))return null;
 let hours=(j-i)*STEP/3600000,flow=7.91*Math.pow(d,0.492)*Math.pow(high,1.7),volume=flow*hours*.36;
 if(!finite(volume)||volume<=0)return null;return {hours,high,low,difference:d,flow,volume}}
// A fully visible suspicious early closure can be trial-calculated with the unchanged day formula.
function trialForEarly(s,e){if(e?.kind!=='earlyClose'||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<1||e.end>=N-1)return null;return estimate(s,e.start,e.end)}
function formatCopy(start,end,c,opts={}){
 if(!finite(start)||!finite(end)||end<=start||!c||!['hours','low','high','difference','flow','volume'].every(k=>finite(c[k]))||c.volume<=0)return null;
 const fmt=t=>new Date(t+8*3600000).toISOString().slice(0,16).replace('T',' ');
 return [opts.early?(opts.paired?'双图重叠 · 一天图疑似提前关闸试算':opts.multi?'三天图疑似提前关闸 · 粗略试算':'疑似提前关闸 · 引水量试算'):opts.paired?'双图重叠区 · 一天图独立估算':opts.multi?'三天图 · 候选时间试算':'单潮引水估算',opts.confirmed?'已核对时间（非实测流量确认）':'时间待复核','开闸时间：'+fmt(start),'关闸时间：'+fmt(end),'历时：'+Math.round(c.hours*60)+' 分钟','开闸前内河稳定水位：'+c.low.toFixed(2)+' m','内河最高水位：'+c.high.toFixed(2)+' m','水位差：'+c.difference.toFixed(2)+' m','平均流量（估算）：'+c.flow.toFixed(1)+' m³/s','引水量（估算）：'+c.volume.toFixed(1)+' 万m³','仅供个人参考，非实测水量'].join('\n')
}
function regression(x,y){let n=x.length,sx=0,sy=0,sxx=0,sxy=0;for(let i=0;i<n;i++){sx+=x[i];sy+=y[i];sxx+=x[i]*x[i];sxy+=x[i]*y[i]}const den=n*sxx-sx*sx;if(Math.abs(den)<1e-9)return null;const slope=(n*sxy-sx*sy)/den;return {slope,intercept:(sy-slope*sx)/n}}
function huber(v,d=.008){const a=Math.abs(v);return a<=d?.5*v*v:d*(a-.5*d)}
// Model comparison: only a secondary candidate; water level alone cannot establish gate position.
function fitBoundary(a,b,s,e){
 const L=Math.max(0,s-14),R=Math.min(N-1,e+14),ys=[],head=[];for(let i=L;i<R;i++){ys.push(a[i+1]-a[i]);head.push(b[i]-a[i])}
 let best=null,near=[];
 for(let S=Math.max(L+3,s-12);S<Math.min(e-6,s+13);S++){
  for(let E=Math.max(S+6,e-16);E<Math.min(R-3,e+15);E++){
   const xs=head.map((v,k)=>L+k>=S&&L+k<E?v:0),m=regression(xs,ys);
   if(!m||m.slope<.015||m.slope>1||Math.abs(m.intercept)>.025)continue;
   let cost=0;for(let k=0;k<xs.length;k++)cost+=huber(ys[k]-m.intercept-m.slope*xs[k]);const row={start:S,end:E,cost};near.push(row);if(!best||cost<best.cost)best=row;
  }
 }
 if(!best)return null;const close=near.filter(x=>x.cost<=best.cost+Math.max(.00004,best.cost*.04));
 return {...best,spread:Math.max(Math.max(...close.map(x=>x.start))-Math.min(...close.map(x=>x.start)),Math.max(...close.map(x=>x.end))-Math.min(...close.map(x=>x.end)))};
}
// Crossing fit: use clearly separated curves rather than relying on obscured center pixels.
function fitCrossing(a,b,e){let xx=[],yy=[];for(let i=Math.max(0,e-6);i<=Math.min(N-1,e+6);i++){let d=b[i]-a[i];if(Math.abs(d)>.027){xx.push(i-e);yy.push(d)}}if(xx.length<4||!xx.some(x=>x<0)||!xx.some(x=>x>=0))return e;const d=regression(xx,yy);if(!d||d.slope>=-.002)return e;let k=Math.ceil(e-d.intercept/d.slope);return Math.abs(k-e)<=2?k:e}
function recoverCrossing(a,b,s,e){
 const xx=[],yy=[];for(let i=Math.max(s,e-10);i<=Math.min(N-1,e+10);i++)if(Math.abs(b[i]-a[i])>=.045){xx.push(i-e);yy.push(a[i])}
 if(xx.length<5||!xx.some(v=>v<0)||!xx.some(v=>v>0))return e;
 const m=regression(xx,yy);if(!m)return e;
 const mae=Math.sqrt(yy.reduce((sum,y,k)=>sum+(y-m.intercept-m.slope*xx[k])**2,0)/yy.length);if(mae>.018)return e;
 for(let i=Math.max(s+1,e-2);i<=Math.min(N-1,e+2);i++){let baseline=m.intercept+m.slope*(i-e);if(b[i]-baseline<=.005)return i}return e;
}
function bridgeNoise(z){let q=z.slice();for(let i=1;i<q.length-1;i++){if(q[i]>0||q[i-1]<=0)continue;let end=i;while(end<q.length&&q[end]<=0&&end-i<3)end++;if(end<q.length&&q[end]>0&&end-i<=2&&q.slice(i,end).every(v=>v>=-.025)){for(let j=i;j<end;j++)q[j]=.001;}}return q}
function changes(a,b,s,e){const result=[];for(let i=s+8;i<e-8;i++){let h1=[],h2=[];for(let k=i-6;k<i;k++){let d=b[k]-a[k];if(d>.12)h1.push((a[k+1]-a[k])/d)}for(let k=i;k<i+6;k++){let d=b[k]-a[k];if(d>.12)h2.push((a[k+1]-a[k])/d)}if(h1.length<5||h2.length<5)continue;const p=median(h1),q=median(h2);if(p>.015&&q>.015&&Math.max(p,q)/Math.min(p,q)>2&&Math.abs(p-q)>.06&&(!result.length||i-result[result.length-1]>12))result.push(i)}return result}
// Complete intake candidates only; absence of a candidate is NOT evidence of no gate activity.
function detect(s){if(!validSeries(s))return [];let a=s.inner,b=s.outer,z=bridgeNoise(b.map((v,i)=>v-a[i])),out=[];for(let i=0;i<N;){if(z[i]<=0){i++;continue}let first=i;while(i<N&&z[i]>0)i++;let last=i-1;if(first===0||i===N||last-first<6)continue;let start=-1;for(let j=first;j+6<=last;j++){if(sm(a,j+6)-sm(a,j)>=.06){start=j;break}}if(start<0)continue;const close=i,calc=estimate(s,start,close);if(!calc||calc.difference<.15)continue;let fit=fitBoundary(a,b,start,close),cross=fitCrossing(a,b,close),recovered=recoverCrossing(a,b,start,close),c=changes(a,b,start,close);let proposedEnd=Math.round(median([close,cross,recovered])); // use local curve consensus; full process model stays advisory
 const adjusted=estimate(s,start,proposedEnd)||calc;let candidates=[{start,end:close},{start,end:cross},{start,end:recovered}];if(fit)candidates.push({start:fit.start,end:fit.end});
 let uncertainty=Math.max(...candidates.map(x=>Math.max(Math.abs(x.start-start),Math.abs(x.end-proposedEnd))),fit?fit.spread:2)*5;
 // No empirical field-calibrated confidence score. Flag differences, near overlaps, weak head and variable phases.
 const review=uncertainty>=5||c.length>0||calc.difference<.25||Math.abs(z[close])<.025;
 out.push({kind:'引水估算',start,end:proposedEnd,...adjusted,review,uncertainty,alternatives:candidates,changes:c,confirmed:false});
 }return out}
function record(s,event){const early=event.kind==='earlyClose';if(early&&!event.confirmed)return null;let c=early?trialForEarly(s,event):estimate(s,event.start,event.end);if(!c)return null;return {start:s.start+event.start*STEP,end:s.start+event.end*STEP,...c,kind:'引水估算',version:early?'3.4.2':VERSION,confirmed:!!event.confirmed,review:early||!!event.review}}
function validRecord(r){return r&&finite(r.start)&&finite(r.end)&&r.end>r.start&&finite(r.volume)&&r.volume>0&&r.kind==='引水估算'}
function mergeHistory(history,rec){let list=Array.isArray(history)?history.filter(validRecord):[];if(!validRecord(rec))return list;let overlapping=list.filter(x=>x.start<rec.end&&rec.start<x.end);
 // Replace a matching event only after the user presses save for the newly reviewed candidate. Reject ambiguous overlap.
 if(overlapping.length>1||overlapping.some(x=>Math.abs(x.start-rec.start)>30*60000||Math.abs(x.end-rec.end)>30*60000))throw Error('与已保存记录重叠，请先核对旧记录，防止重复统计');
 return [...list.filter(x=>!overlapping.includes(x)),rec].sort((a,b)=>a.start-b.start)}
const dayKey=t=>new Date(t+8*3600000).toISOString().slice(0,10);
function aggregate(history){const days=new Map();for(const r of history.filter(validRecord)){let date=dayKey(r.start),d=days.get(date)||{date,count:0,volume:0};d.count++;d.volume+=r.volume;days.set(date,d)}return [...days.values()].sort((a,b)=>b.date.localeCompare(a.date))}
return {validSeries,estimate,trialForEarly,formatCopy,detect,record,mergeHistory,aggregate,dayKey,STEP,VERSION};
});
