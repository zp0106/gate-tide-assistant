/* Three-day decoder, separate from the stable one-day path. Only uses local screenshot pixels. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterMultiImage=api})(globalThis,function(){
'use strict';
const median=v=>{const a=v.slice().sort((x,y)=>x-y);return a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2};
const red=(r,g,b)=>r>135&&g<110&&b<135&&r-g>60,green=(r,g,b)=>g>115&&r<165&&b<150&&g-r>52&&g-b>45;
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0);
function trace(img,g,axis){
 const {width:w,height:h,data:d}=img,n=864,len=g.x1-g.x0+1,y0=Math.max(0,Math.round(g.origin-1)),y1=Math.min(h,Math.round(g.yEnd+2)),raw=[[],[]],cores=[[],[]],missing=[[],[]];
 const center=(ys,wt)=>ys.reduce((a,y,i)=>a+y*wt[i],0)/wt.reduce((a,b)=>a+b,0),toValue=y=>axis.top-(y-g.origin)*axis.dy/g.spacing;
 for(let x=g.x0;x<=g.x1;x++){let ys=[[],[]],wt=[[],[]];for(let y=y0;y<y1;y++){const p=(y*w+x)*4,r=d[p],gg=d[p+1],b=d[p+2];if(red(r,gg,b)){ys[0].push(y);wt[0].push(r-gg);if(r-gg>90)cores[0].push([r,gg,b])}if(green(r,gg,b)){ys[1].push(y);wt[1].push(gg-r);if(gg-r>95&&gg-b>75)cores[1].push([r,gg,b])}}
  if(ys[1].length&&Math.max(...ys[1])-Math.min(...ys[1])>Math.max(8,13*w/945)){const lower=Math.max(...ys[1])-Math.max(3,5*w/945),ix=ys[1].map((y,i)=>[y,i]).filter(p=>p[0]>=lower);wt[1]=ix.map(p=>wt[1][p[1]]);ys[1]=ix.map(p=>p[0])}
  for(let k=0;k<2;k++){if(!ys[k].length){raw[k].push(null);missing[k].push(x-g.x0)}else raw[k].push(toValue(center(ys[k],wt[k])))}
 }
 const interp=a=>{const b=a.slice();for(let i=0;i<b.length;i++){if(b[i]!==null)continue;let l=i-1,r=i+1;while(l>=0&&a[l]===null)l--;while(r<a.length&&a[r]===null)r++;if(l<0||r>=a.length)throw Error('三天图曲线边缘缺失，请保留完整截图');b[i]=a[l]+(a[r]-a[l])*(i-l)/(r-l)}return b};
 for(const a of raw){let run=0,long=0;for(const v of a){if(v===null){run++;long=Math.max(long,run)}else run=0}if(a.filter(v=>v===null).length>len*.10||long>17)throw Error('三天图曲线遮挡过多，不能可靠识别')}
 const base=interp(raw[0]);let restored=0;
 // Decompose antialias colors only in short red gaps with geometric corroboration.
 if(cores.every(c=>c.length>40)){
 const bases=cores.map(c=>[0,1,2].map(i=>255-median(c.map(p=>p[i])))),[R,G]=bases,rr=dot(R,R),gg=dot(G,G),rg=dot(R,G),den=rr*gg-rg*rg;
 if(den>1){for(const j of missing[0]){let l=j-1,r=j+1;while(l>=0&&raw[0][l]===null)l--;while(r<len&&raw[0][r]===null)r++;if(l<0||r>=len||r-l>8)continue;const predicted=g.origin+(axis.top-base[j])*g.spacing/axis.dy,ys=[],wt=[];for(let y=Math.max(y0,Math.floor(predicted-3));y<=Math.min(y1-1,Math.ceil(predicted+3));y++){if(Math.abs(y-predicted)>Math.max(1.5,2*w/945))continue;let p=(y*w+g.x0+j)*4,v=[255-d[p],255-d[p+1],255-d[p+2]],vr=dot(v,R),vg=dot(v,G),ar=(vr*gg-vg*rg)/den,ag=(vg*rr-vr*rg)/den;if(ar<.08||ag<.08||ar+ag>1.13)continue;const res=Math.hypot(...v.map((z,i)=>z-ar*R[i]-ag*G[i]));if(res<20){ys.push(y);wt.push(ar)}}if(ys.length){raw[0][j]=toValue(center(ys,wt));restored++}}}
 }
 const arr=raw.map(interp).map(a=>Array.from({length:n},(_,i)=>{const x=i*(len-1)/(n-1),l=Math.floor(x),r=Math.min(len-1,l+1);return a[l]+(a[r]-a[l])*(x-l)}));
 return {inner:arr[0],outer:arr[1],gaps:raw.map(a=>a.filter(v=>v===null).length),restored,columns:len};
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
 let status=delta<=.035?'吻合':'待复核';if(delta>.035&&delta<=.15&&own===0&&other>=4){a[k]=q.value;status='遮挡点按表格恢复'}
 result.push({kind:['长江最高','长江最低','内河最高','内河最低'][j],stamp:q.stamp,table:q.value,curve:prior,status})
 }return result}
return {trace,tableRows,checkTable};
});
