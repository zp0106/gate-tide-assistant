/* Experimental local chart digitizer: no network requests or storage. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterImage=api})(globalThis,function(){
'use strict';
const N=288,STEP=300000;
const median=a=>{const x=a.slice().sort((a,b)=>a-b);return x.length%2?x[(x.length-1)/2]:(x[x.length/2-1]+x[x.length/2])/2};
function timeAxis(labels,x0,x1,now=Date.now(),allowThree=false){
 if(!Array.isArray(labels)||labels.length<3||!(x1>x0))throw Error('时间刻度识别不完整，请截取完整的一天趋势图');
 const year=Number(new Intl.DateTimeFormat('en',{timeZone:'Asia/Shanghai',year:'numeric'}).format(now)),points=[];
 for(const l of labels){const m=String(l.t).match(/^(\d{2})-(\d{2})\s*(\d{2}):(\d{2}):(\d{2})$/);if(!m||!Number.isFinite(l.x))continue;let [mo,d,h,mi,se]=m.slice(1).map(Number);if(mo<1||mo>12||d<1||d>31||h>23||mi>59||se>59)continue;
  let t=Date.UTC(year,mo-1,d,h-8,mi,se);
  if(t>now+2*86400000)t=Date.UTC(year-1,mo-1,d,h-8,mi,se);
  const check=new Date(t+8*3600000);if(check.getUTCMonth()!==mo-1||check.getUTCDate()!==d)continue;
  points.push({t,x:l.x})
 }
 if(points.length<3)throw Error('时间轴无法识别，请保留完整日期和时间');
 points.sort((a,b)=>a.x-b.x);let start=points[0].t,xspan=x1-x0;
 const validate=count=>{const expected=xspan/(count-1);let inliers=0;
  for(let i=0;i<points.length;i++){const p=points[i],n=(p.t-start)/STEP;if(!Number.isInteger(n)||n<0||n>=count||i&&p.t<=points[i-1].t)return null;const err=Math.abs(p.x-(x0+n*expected));if(err<=Math.max(6,xspan*.017))inliers++;if(err>Math.max(24,xspan*.04))return null}
  if(inliers<2||Math.abs(points[0].x-x0)>Math.max(24,xspan*.04)||points[points.length-1].t-start<count*STEP/3||start+(count-1)*STEP>now+6*3600000)return null;
  return {start,points,width:expected,count};
 };
 let result=validate(288);if(!result&&allowThree)result=validate(864);
 if(!result)throw Error(allowThree?'无法确认一天或三天趋势图；七天图暂不支持':'只支持一天趋势图，请勿使用三天或七天图');
 return result
}
function groupRows(counts,min,maxGroup){let groups=[],buf=[];for(let y=0;y<counts.length;y++){if(counts[y]<min)continue;if(buf.length&&y-buf[buf.length-1]>2){groups.push(buf);buf=[]}buf.push(y)}if(buf.length)groups.push(buf);return groups.filter(q=>q.length<=maxGroup).map(q=>q.reduce((a,b)=>counts[a]>counts[b]?a:b))}
function findGrid(img){const {width:w,height:h,data:d}=img;if(w<600||h<240||w*h>12000000)throw Error('图片尺寸不足或过大，请使用原始清晰截图');let maskMode=0,counts=new Float32Array(h);
 const isGrid=(i,mode)=>{const r=d[i],g=d[i+1],b=d[i+2];return mode===0?r>=225&&r<=249&&b-r>=4&&b-r<=17&&g-r>=1&&g-r<=9:r>=225&&r<=250&&g>=225&&g<=253&&b>=225&&b<=254&&Math.max(r,g,b)-Math.min(r,g,b)<25};
 let best=null;
 for(let mode=0;mode<2&&!best;mode++){counts.fill(0);for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++)if(isGrid((y*w+x)*4,mode))s++;counts[y]=s}
  const peaks=groupRows(counts,w*.46,Math.max(4,w*.008));let options=[];
  for(const y of peaks){for(let step=Math.max(12,Math.floor(w*.022));step<Math.max(14,w*.083);step++){
   const good=[];for(let j=0;j<6;j++){let goal=y+j*step;let p=peaks.reduce((a,b)=>Math.abs(a-goal)<Math.abs(b-goal)?a:b,peaks[0]);if(Number.isFinite(p)&&Math.abs(p-goal)<=Math.max(2,w*.002))good.push({j,y:p})}
   if(good.length>=5)options.push({good,y,step,mode})
  }}
  // Highest matching grid first; reject table rows by requiring both colored traces across the region.
  options.sort((a,b)=>b.good.length-a.good.length);
  for(const opt of options.slice(0,120)){let xa=w,xb=0;for(let x=Math.round(w*.07);x<Math.floor(w*.90);x++){let n=0;for(let p of opt.good)if(isGrid((p.y*w+x)*4,opt.mode))n++;if(n>=Math.max(2,Math.floor(opt.good.length/2))){xa=Math.min(xa,x);xb=Math.max(xb,x)}}
   if(xb-xa<w*.45)continue;
   let redX=new Set(),greenX=new Set();for(let y=Math.max(0,opt.y-2);y<Math.min(h,opt.y+6*opt.step+4);y++)for(let x=xa;x<=xb;x++){let p=(y*w+x)*4,r=d[p],g=d[p+1],b=d[p+2];if(r>135&&g<110&&b<135&&r-g>60)redX.add(x);if(g>115&&r<165&&b<150&&g-r>52&&g-b>45)greenX.add(x)}
   if(redX.size<(xb-xa)*.65||greenX.size<(xb-xa)*.65)continue;
   // Weighted line center at all detected ticks, then least squares grid fit.
   let a=[],b=[];for(const p of opt.good){let tot=0,wy=0;for(let y=Math.max(0,p.y-2);y<Math.min(h,p.y+3);y++)for(let x=xa;x<=xb;x++){const idx=(y*w+x)*4;if(isGrid(idx,opt.mode)){const weight=255-d[idx];tot+=weight;wy+=weight*y}}if(tot){a.push(p.j);b.push(wy/tot)}}if(a.length<4)continue;const am=a.reduce((s,v)=>s+v,0)/a.length,bm=b.reduce((s,v)=>s+v,0)/b.length;const den=a.reduce((s,v)=>s+(v-am)**2,0);const spacing=a.reduce((s,v,i)=>s+(v-am)*(b[i]-bm),0)/den,origin=bm-am*spacing;
   if(!Number.isFinite(spacing)||spacing<12)continue;
   best={width:w,height:h,x0:xa,x1:xb,origin,spacing,yEnd:origin+spacing*6};break
  }
 }
 if(!best)throw Error('找不到完整的红色内河、绿色长江水位趋势图；请截取原始一天图');
 return best
}
function verticalFit(words,g){
 const entries=words.map(q=>({index:Math.round((q.y-g.origin)/g.spacing),value:Number(String(q.t).replace(/^\.|\.$/g,'')),y:q.y})).filter(q=>Number.isFinite(q.value)&&q.index>=0&&q.index<=6&&Math.abs(q.y-g.origin-q.index*g.spacing)<g.spacing*.42);
 let best=null;
 for(const a of entries)for(const b of entries){if(b.index-a.index<2)continue;const d=(a.value-b.value)/(b.index-a.index),top=a.value+a.index*d;if(d<=0||d>5||top>30)continue;const ins=entries.filter(q=>Math.abs(top-q.index*d-q.value)<.025);if(ins.length<4||Math.max(...ins.map(q=>q.index))-Math.min(...ins.map(q=>q.index))<4)continue;if(!best||ins.length>best.count)best={dy:d,top,count:ins.length}}
 return best
}
function consensusVertical(words,g){
 const entries=words.map(q=>({index:Math.round((q.y-g.origin)/g.spacing),value:Number(String(q.t).replace(/^\.|\.$/g,'')),y:q.y})).filter(q=>Number.isFinite(q.value)&&q.index>=0&&q.index<=6&&Math.abs(q.y-g.origin-q.index*g.spacing)<g.spacing*.42);
 let best=null;for(const a of entries)for(const b of entries){if(b.index-a.index<2)continue;const dy=(a.value-b.value)/(b.index-a.index),top=a.value+a.index*dy;if(dy<=0||dy>5||top>30)continue;const ins=entries.filter(q=>Math.abs(top-q.index*dy-q.value)<.025);if(ins.length<4||Math.max(...ins.map(q=>q.index))-Math.min(...ins.map(q=>q.index))<4)continue;const error=entries.reduce((v,q)=>v+Math.abs(top-q.index*dy-q.value),0);if(!best||ins.length>best.ins.length||ins.length===best.ins.length&&error<best.error)best={ins,error}}
 if(!best)return null;const slopes=[];for(const a of best.ins)for(const b of best.ins)if(b.index-a.index>=2)slopes.push((a.value-b.value)/(b.index-a.index));if(!slopes.length)return null;const dy=median(slopes),top=median(best.ins.map(q=>q.value+q.index*dy));return {dy,top,count:best.ins.length}
}
// If a three-day axis OCR fails, independently decoded day-axis labels can
// corroborate it only with the same chart geometry and a majority of visible ticks.
function referenceVertical(words,g,ref){
 if(!ref||!Number.isFinite(ref.axisTop)||!Number.isFinite(ref.axisDy)||!(ref.axisDy>0)||!g.width||!ref.width)return null;
 const ratio=g.width/ref.width;if(Math.abs(ref.spacing*ratio-g.spacing)>g.spacing*.025||Math.abs(ref.origin*ratio-g.origin)>g.width*.012)return null;
 const entries=words.map(q=>({i:Math.round((q.y-g.origin)/g.spacing),v:Number(String(q.t).replace(/^\.|\.$/g,'')),y:q.y})).filter(q=>Number.isFinite(q.v)&&q.i>=0&&q.i<=6&&Math.abs(q.y-g.origin-q.i*g.spacing)<g.spacing*.42);
 const distinct=new Set(entries.map(q=>q.i)),agree=new Set(entries.filter(q=>Math.abs(ref.axisTop-q.i*ref.axisDy-q.v)<.035).map(q=>q.i));
 if(agree.size<3||agree.size<=distinct.size/2||Math.max(...agree)-Math.min(...agree)<2)return null;
 return {dy:ref.axisDy,top:ref.axisTop,count:agree.size,dayVerified:true}
}
function trace(img,g,axis){const {width:w,height:h,data:d}=img;let arrays=[],gaps=[],edgeOverlapStart=null;
 for(const type of ['red','green']){
  let a=[],missing=[];
  for(let i=0;i<N;i++){let x=g.x0+(g.x1-g.x0)*i/(N-1),left=Math.max(g.x0,Math.round(x)-1),right=Math.min(g.x1,Math.round(x)+1);let ys=[],weights=[];
   for(let y=Math.max(0,Math.round(g.origin-1));y<Math.min(h,Math.round(g.yEnd+2));y++)for(let j=left;j<=right;j++){let p=(y*w+j)*4,r=d[p],gg=d[p+1],b=d[p+2];const ok=type==='red'?r>135&&gg<110&&b<135&&r-gg>60:gg>115&&r<165&&b<150&&gg-r>52&&gg-b>45;
    if(ok){ys.push(y);weights.push(Math.max(1,type==='red'?r-gg:gg-r)*Math.exp(-.9*(j-x)**2))}
   }
   if(!ys.length){a.push(null);missing.push(i);continue}
   if(type==='green'&&Math.max(...ys)-Math.min(...ys)>Math.max(8,13*w/945)){let max=Math.max(...ys);ys=ys.map((y,k)=>({y,k})).filter(q=>q.y>=max-Math.max(3,5*w/945));weights=ys.map(q=>weights[q.k]);ys=ys.map(q=>q.y)}
   const total=weights.reduce((s,v)=>s+v,0),center=ys.reduce((s,y,k)=>s+y*weights[k],0)/total;
   a.push(axis.top-(center-g.origin)*axis.dy/g.spacing)
  }
  let maxGap=0,run=0;for(const v of a){if(v===null){run++;maxGap=Math.max(maxGap,run)}else run=0}
  if(missing.length>18||maxGap>7||a[0]===null)throw Error('曲线遮挡或缺失过多，无法可靠估算');
  arrays.push(a);gaps.push(missing.length)
 }
 // A few terminal red pixels can be completely covered by the green trace.
 // Recover only corroborated near-overlap, mark it, and never infer a close there.
 const [red,green]=arrays;
 if(red[N-1]===null){
  let i=N-1;while(i>=0&&red[i]===null)i--;const count=N-1-i;
  if(count>3||i<3||red[i-1]===null||green.slice(i-1).some(v=>v===null)||Math.abs(red[i]-green[i])>.065||Math.abs(red[i-1]-green[i-1])>.085||green.slice(i).some(v=>Math.abs(v-green[i])>.065))throw Error('曲线遮挡或缺失过多，无法可靠估算');
  edgeOverlapStart=i+1;for(let j=i+1;j<N;j++)red[j]=green[j];
 }
 for(const a of arrays){
  if(a[N-1]===null)throw Error('曲线遮挡或缺失过多，无法可靠估算');
  for(let i=0;i<N;i++){if(a[i]!==null)continue;let l=i-1,r=i+1;while(l>=0&&a[l]===null)l--;while(r<N&&a[r]===null)r++;if(l<0||r>=N)throw Error('曲线缺失');a[i]=a[l]+(a[r]-a[l])*(i-l)/(r-l)}
 }
 return {inner:red,outer:green,gaps,...(edgeOverlapStart===null?{}:{edgeOverlapStart})}
}
function parseWords(tsv,box,scale){
 const lines=String(tsv||'').split('\n').slice(1),out=[];for(const line of lines){const c=line.split('\t');if(c[0]!=='5'||c.length<12)continue;const t=c.slice(11).join('\t').trim();if(!t)continue;out.push({t,x:box[0]+(+c[6]+ +c[8]/2)/scale,y:box[1]+(+c[7]+ +c[9]/2)/scale})}return out
}
function parseTimeWords(words){let res=[];for(let k=0;k<words.length;k++){let {t,x}=words[k];if(/^\d{2}-\d{2}$/.test(t)&&words[k+1]&&/^\d{2}:\d{2}:\d{2}$/.test(words[k+1].t)){t+=words[k+1].t;x=(x*5+words[k+1].x*8)/13}let m=t.match(/(\d{2}-\d{2})\s*(\d{2}:\d{2}:\d{2})/);if(m)res.push({t:m[1]+' '+m[2],x})}return res}
return {timeAxis,findGrid,verticalFit,consensusVertical,referenceVertical,trace,parseWords,parseTimeWords};
});
