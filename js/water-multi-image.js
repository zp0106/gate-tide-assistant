/* Three-day decoder, separate from the stable one-day path. Only uses local screenshot pixels. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterMultiImage=api})(globalThis,function(){
'use strict';
const median=v=>{const a=v.slice().sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2};
const red=(r,g,b)=>r>135&&g<110&&b<135&&r-g>60,green=(r,g,b)=>g>115&&r<165&&b<150&&g-r>52&&g-b>45;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
function repairHorizontal(g,time){
 if(time?.count!==864||time.points?.length<4)return g;
 const p=time.points,step=300000,d1=(p[1].t-time.start)/step,d2=(p[2].t-time.start)/step;
 if(!(d2>d1))return g;
 const slope=(p[2].x-p[1].x)/(d2-d1),start=p[1].x-d1*slope,end=start+863*slope,w=g.width;
 if(!(slope>0)||!Number.isFinite(w)||Math.abs(end-g.x1)>Math.max(5,w*.007)||Math.abs(start-p[0].x)>Math.max(5,w*.009))return g;
 const delta=Math.abs(start-g.x0);
 return delta>Math.max(2.5,w*.003)&&delta<w*.035&&start>=0&&start<g.x1?{...g,x0:Math.round(start),axisRepaired:true}:g
}
// A second image can corroborate the chart layout, but only if the
// normalized grid and independent interior time labels support the same axis.
function repairFromDay(g,time,ref){
 if(time?.count!==864||time.points?.length<4||!ref?.width||!g.width||!Number.isFinite(ref.spacing)||!Number.isFinite(g.spacing))return g;
 const ratio=g.width/ref.width,w=g.width,x0=ref.x0*ratio,x1=ref.x1*ratio;
 if(!Number.isFinite(x0)||!Number.isFinite(x1)||x1-x0<w*.45||Math.abs(ref.spacing*ratio-g.spacing)>g.spacing*.025||Math.abs(ref.origin*ratio-g.origin)>w*.012)return g;
 if(Math.max(Math.abs(x0-g.x0),Math.abs(x1-g.x1))>w*.035)return g;
 let p=time.points;for(const q of p.slice(1,3)){
  const j=(q.t-time.start)/300000;if(!Number.isInteger(j)||Math.abs(q.x-(x0+j*(x1-x0)/863))>Math.max(3,w*.006))return g;
 }
 if(Math.abs(p[0].x-x0)>Math.max(6,w*.01))return g;
 let minDelta=g.axisRepaired?.7:Math.max(2.5,w*.003),a=Math.abs(x0-g.x0)>minDelta?Math.round(x0):g.x0,b=Math.abs(x1-g.x1)>minDelta?Math.round(x1):g.x1;
 return a===g.x0&&b===g.x1?g:{...g,x0:a,x1:b,axisRepaired:true,axisRepairedFromDay:true}
}
// A steep narrow stroke is not a filled marker. Detect a genuinely thick
// green interior in two dimensions before trimming the marker's vertical pixels.
function markerColumns(mask,width,height,imageWidth){
 const core=new Uint8Array(width),out=new Uint8Array(width),radius=Math.max(3,Math.floor(4.5*imageWidth/945)),padding=Math.max(1,Math.round(6*imageWidth/945));
 const disk=[];for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++)if(x*x+y*y<=radius*radius)disk.push(y*width+x);
 for(let y=radius;y<height-radius;y++)for(let x=radius;x<width-radius;x++){
  const i=y*width+x;if(!mask[i]||!mask[i-radius]||!mask[i+radius]||!mask[i-radius*width]||!mask[i+radius*width])continue;
  if(disk.every(offset=>mask[i+offset]))core[x]=1
 }
 for(let x=0;x<width;x++)if(core[x])out.fill(1,Math.max(0,x-padding),Math.min(width,x+padding+1));
 return out
}
// Measure red-stroke width using isolated, nearly horizontal pixels. Where the
// green curve masks a red edge, infer its centre from the visible edge and
// measured width. Do not move isolated red columns or invent hidden extrema.
function refineOcclusion(img,g,axis,inner,bases){
 const {width:w,height:h,data:d}=img,n=inner.length,len=g.x1-g.x0+1,y0=Math.max(0,Math.round(g.origin-1)),y1=Math.min(h,Math.round(g.yEnd+2));
 const [R,G]=bases,rr=dot(R,R),gg=dot(G,G),rg=dot(R,G),den=rr*gg-rg*rg;
 if(den<=1||n!==864||len<2)return inner;
 const unit=w/945,clamp=x=>Math.max(0,Math.min(1,x)),sample=(a,x)=>{let l=Math.floor(x),r=Math.min(a.length-1,l+1);return a[l]+(a[r]-a[l])*(x-l)};
 const ref=Array.from({length:len},(_,j)=>g.origin-y0+(axis.top-sample(inner,j*(n-1)/(len-1)))*g.spacing/axis.dy);
 const cols=Array.from({length:len},(_,j)=>{
  const red=[],green=[],res=[],sum=[],lo=Math.max(0,Math.floor(ref[j]-Math.max(6,8*unit))),hi=Math.min(y1-y0-1,Math.ceil(ref[j]+Math.max(6,8*unit)));
  for(let y=lo;y<=hi;y++){const k=((y+y0)*w+g.x0+j)*4,v=[255-d[k],255-d[k+1],255-d[k+2]],vr=dot(v,R),vg=dot(v,G),a=(vr*gg-vg*rg)/den,b=(vg*rr-vr*rg)/den;red[y]=clamp(a);green[y]=clamp(b);sum[y]=a+b;res[y]=Math.hypot(...v.map((z,i)=>z-a*R[i]-b*G[i]))}
  return {red,green,res,sum,lo,hi};
 });
 const widths=[];
 for(let j=3;j<len-3;j++){if(Math.abs(ref[j+2]-ref[j-2])>1.5*unit)continue;const c=cols[j];let mass=0,other=false;for(let y=c.lo;y<=c.hi;y++){if(Math.abs(y-ref[j])>=4*unit||c.res[y]>=20)continue;mass+=c.red[y];if(c.green[y]>.18)other=true}
 if(!other&&mass>1.3*unit&&mass<5*unit)widths.push(mass)}
 if(widths.length<12)return inner;
 const width=median(widths),delta=Array(len).fill(0);
 for(let j=0;j<len;j++){const c=cols[j],core=[],greens=[];let mass=0,cent=0,mx=0,gm=0,gc=0;
  for(let y=c.lo;y<=c.hi;y++){if(Math.abs(y-ref[j])>=Math.max(4,6*unit))continue;if(c.green[y]>.30){greens.push(y);gm+=c.green[y];gc+=y*c.green[y]}if(c.res[y]<20&&c.red[y]>.055&&c.sum[y]<1.16){core.push(y);mass+=c.red[y];cent+=y*c.red[y];mx=Math.max(mx,c.red[y])}}
  if(!core.length||!greens.length)continue;let avg=cent/mass;
  const slope=Math.abs(ref[Math.min(len-1,j+2)]-ref[Math.max(0,j-2)])/4,span=width*Math.sqrt(1+slope*slope);
  if(mass>=span*.85)continue;
  if(mx>.35){const side=avg-gc/gm;if(Math.abs(side)>.45){let q;if(side>0){let k=core.at(-1),a=c.red[k],b=c.red[k+1];q=a>.3&&b<.3?k+(a-.3)/(a-b)-span/2:avg-span*.15}else{let k=core[0],a=c.red[k],b=c.red[k-1];q=a>.3&&b<.3?k-(a-.3)/(a-b)+span/2:avg+span*.15}if(Math.abs(q-avg)<span*.75)avg=q}}
  if(Math.abs(avg-ref[j])<=Math.max(2,3*unit))delta[j]=avg-ref[j];
 }
 return inner.map((v,i)=>v-.75*sample(delta,i*(len-1)/(n-1))*axis.dy/g.spacing);
}
function trace(img,g,axis,relaxed=false){
 const {width:w,height:h,data:d}=img,n=864,len=g.x1-g.x0+1,y0=Math.max(0,Math.round(g.origin-1)),y1=Math.min(h,Math.round(g.yEnd+2)),raw=[[],[]],cores=[[],[]],missing=[[],[]];
 const redStroke=relaxed?((r,g,b)=>r>125&&g<165&&b<190&&r-g>40&&r-b>24):red,greenStroke=relaxed?((r,g,b)=>g>105&&r<205&&b<190&&g-r>38&&g-b>32):green;
 const mask=new Uint8Array(len*(y1-y0));for(let y=y0;y<y1;y++)for(let x=g.x0;x<=g.x1;x++){const k=(y*w+x)*4;if(greenStroke(d[k],d[k+1],d[k+2]))mask[(y-y0)*len+x-g.x0]=1}
 const markers=markerColumns(mask,len,y1-y0,w);
 const center=(ys,wt)=>ys.reduce((a,y,i)=>a+y*wt[i],0)/wt.reduce((a,b)=>a+b,0),toValue=y=>axis.top-(y-g.origin)*axis.dy/g.spacing;
 for(let x=g.x0;x<=g.x1;x++){let ys=[[],[]],wt=[[],[]];for(let y=y0;y<y1;y++){const p=(y*w+x)*4,r=d[p],gg=d[p+1],b=d[p+2];if(redStroke(r,gg,b)){ys[0].push(y);wt[0].push(r-gg);if(r-gg>90)cores[0].push([r,gg,b])}if(greenStroke(r,gg,b)){ys[1].push(y);wt[1].push(gg-r);if(gg-r>95&&gg-b>75)cores[1].push([r,gg,b])}}
  if(markers[x-g.x0]&&ys[1].length&&Math.max(...ys[1])-Math.min(...ys[1])>Math.max(8,13*w/945)){const lower=Math.max(...ys[1])-Math.max(3,5*w/945),ix=ys[1].map((y,i)=>[y,i]).filter(p=>p[0]>=lower);wt[1]=ix.map(p=>wt[1][p[1]]);ys[1]=ix.map(p=>p[0])}
  for(let k=0;k<2;k++){if(!ys[k].length){raw[k].push(null);missing[k].push(x-g.x0)}else raw[k].push(toValue(center(ys[k],wt[k])))}
 }
 const interp=a=>{const b=a.slice();for(let i=0;i<b.length;i++){if(b[i]!==null)continue;let l=i-1,r=i+1;while(l>=0&&a[l]===null)l--;while(r<a.length&&a[r]===null)r++;if(l<0||r>=a.length)throw Error('三天图曲线边缘缺失，请保留完整截图');b[i]=a[l]+(a[r]-a[l])*(i-l)/(r-l)}return b};
 for(const a of raw){let run=0,long=0;for(const v of a){if(v===null){run++;long=Math.max(long,run)}else run=0}if(a.filter(v=>v===null).length>len*.10||long>17)throw Error('三天图曲线遮挡过多，不能可靠识别')}
 const base=interp(raw[0]);let restored=0,colorBases=null;
 // Decompose antialias colors only in short red gaps with geometric corroboration.
 if(cores.every(c=>c.length>40)){
 const bases=cores.map(c=>[0,1,2].map(i=>255-median(c.map(p=>p[i])))),[R,G]=bases,rr=dot(R,R),gg=dot(G,G),rg=dot(R,G),den=rr*gg-rg*rg;colorBases=bases;
 if(den>1){for(const j of missing[0]){let l=j-1,r=j+1;while(l>=0&&raw[0][l]===null)l--;while(r<len&&raw[0][r]===null)r++;if(l<0||r>=len||r-l>8)continue;const predicted=g.origin+(axis.top-base[j])*g.spacing/axis.dy,ys=[],wt=[];for(let y=Math.max(y0,Math.floor(predicted-3));y<=Math.min(y1-1,Math.ceil(predicted+3));y++){if(Math.abs(y-predicted)>Math.max(1.5,2*w/945))continue;let p=(y*w+g.x0+j)*4,v=[255-d[p],255-d[p+1],255-d[p+2]],vr=dot(v,R),vg=dot(v,G),ar=(vr*gg-vg*rg)/den,ag=(vg*rr-vr*rg)/den;if(ar<.08||ag<.08||ar+ag>1.13)continue;const res=Math.hypot(...v.map((z,i)=>z-ar*R[i]-ag*G[i]));if(res<20){ys.push(y);wt.push(ar)}}if(ys.length){raw[0][j]=toValue(center(ys,wt));restored++}}}
 }
 const arr=raw.map(interp).map(a=>Array.from({length:n},(_,i)=>{const x=i*(len-1)/(n-1),l=Math.floor(x),r=Math.min(len-1,l+1);return a[l]+(a[r]-a[l])*(x-l)}));
 return {inner:arr[0],estimateInner:!relaxed&&colorBases?refineOcclusion(img,g,axis,arr[0],colorBases):null,outer:arr[1],gaps:raw.map(a=>a.filter(v=>v===null).length),restored,columns:len,markerColumns:markers.reduce((a,b)=>a+b,0),axisRepaired:!!g.axisRepaired,relaxedTrace:relaxed};
}
function tableRows(words,w){const groups=[];for(const q of words.slice().sort((a,b)=>a.y-b.y)){let last=groups.at(-1);if(!last||Math.abs(q.y-last[0].y)>Math.max(4,w*.009)){last=[];groups.push(last)}last.push(q)}
 const out=[];for(const group of groups){let q=group.sort((a,b)=>a.x-b.x).map(x=>x.t);if(q.length!==9||!/^20\d{2}-\d{2}-\d{2}$/.test(q[0]))continue;const values=[];for(const k of [1,3,5,7]){const v=Number(q[k+1]),m=q[k].match(/^(\d{2}):(\d{2}):(\d{2})$/);if(!m||+m[1]>=24||+m[2]>=60||+m[3]>=60||!Number.isFinite(v)||v<0||v>30)break;const stamp=Date.parse(q[0]+'T'+q[k]+'+08:00');if(!Number.isFinite(stamp)||new Date(stamp+8*3600000).toISOString().slice(0,10)!==q[0])break;values.push({stamp,value:v})}
 if(values.length===4&&values[0].value>=values[1].value&&values[2].value>=values[3].value)out.push({date:q[0],values})
 }
 // Require multiple chronological daily rows, not a coincidental number sequence.
 return out.length>=2&&out.some((q,i)=>i&&Date.parse(q.date)-Date.parse(out[i-1].date)===86400000)?out:[]
}
function checkTable(img,g,axis,s,rows){const n=s.inner.length,d=img.data,w=img.width,h=img.height,result=[];for(const row of rows)for(let j=0;j<4;j++){const q=row.values[j],k=(q.stamp-s.start)/300000;if(!Number.isInteger(k)||k<0||k>=n)continue;
 const c=j<2?'outer':'inner',a=s[c],prior=a[k],delta=Math.abs(prior-q.value),x=Math.round(g.x0+(g.x1-g.x0)*k/(n-1)),y=Math.round(g.origin+(axis.top-q.value)*g.spacing/axis.dy);let own=0,other=0;
 for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){const p=(yy*w+xx)*4,r=d[p],gg=d[p+1],b=d[p+2];if((c==='inner'?red:green)(r,gg,b))own++;if((c==='inner'?green:red)(r,gg,b))other++}
 let status=delta<=.035?'吻合':'待复核';if(delta>.035&&delta<=.15&&own===0&&other>=4){a[k]=q.value;if(c==='inner'&&Array.isArray(s.estimateInner))s.estimateInner[k]=q.value;status='遮挡点按表格恢复'}
 result.push({kind:['长江最高','长江最低','内河最高','内河最低'][j],stamp:q.stamp,table:q.value,curve:prior,status})
 }return result}
return {refineOcclusion,trace,tableRows,checkTable,repairHorizontal,repairFromDay,markerColumns};
});
