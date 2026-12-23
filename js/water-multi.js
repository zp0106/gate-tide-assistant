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
function classify(s){if(!valid(s))return [];const a=smooth(s.inner),out=scan(s),used=new Set();
 for(const p of peaks(s)){let hit=out.filter(e=>e.window&&!used.has(e)&&p>=e.window[0]-10&&p<=e.window[1]+10).sort((x,y)=>Math.abs(p-(x.window[0]+x.window[1])/2)-Math.abs(p-(y.window[0]+y.window[1])/2))[0];if(hit){hit.peak=p;used.add(hit);continue}
  const l=Math.max(0,p-35),r=Math.min(a.length-1,p+35),prior=median(a.slice(Math.max(0,p-50),Math.max(1,p-28))),rise=max(a.slice(l,r+1))-prior;const flat=rise<.08;
  out.push({kind:flat?'noResponse':'unclear',start:null,end:null,peak:p,review:true,riverPeak:s.outer[p],innerAtPeak:s.inner[p],rise,reason:flat?'内河无明显上涨；不能证明实际闸门状态，不计引水量。':'走势不清楚，不能可靠确定引水边界。'})
 }
 return out.sort((a,b)=>(a.peak??a.start??a.end??0)-(b.peak??b.start??b.end??0))
}
function edges(s){return scan(s).filter(x=>x.kind==='partial')}
function matchHistory(e,s,history){if(e.start===null||e.end===null||!Array.isArray(history))return null;const start=s.start+e.start*STEP,end=s.start+e.end*STEP;
 const hits=history.filter(r=>r&&r.kind==='引水估算'&&r.confirmed&&r.version!=='3.4.0-three-day'&&r.source!=='three-day'&&Number.isFinite(r.volume)&&r.volume>0&&Math.abs(r.start-start)<=30*60000&&Math.abs(r.end-end)<=30*60000);return hits.length===1?hits[0]:null}
function preview(s,i,j){if(!valid(s)||s.inner.length!==864||!Number.isInteger(i)||!Number.isInteger(j)||i<2||j>=s.inner.length-2||j<=i)return null;const a=s.inner,round=x=>Math.round(x*100)/100,low=round(median(a.slice(i-2,i+1))),high=round(max(smooth(a.slice(i,j+1)))),difference=round(high-low);if(difference<.11||high<=0)return null;const hours=(j-i)*STEP/3600000,flow=7.91*difference**.492*high**1.7,volume=flow*hours*.36;return {hours,high,low,difference,flow,volume}}
return {valid,classify,edges,matchHistory,preview,STEP,peaks};
});
