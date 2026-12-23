/* User-selected screenshots are decoded locally. No image data is saved or uploaded. */
(function(){
'use strict';
const el=id=>document.getElementById(id);
if(!el('waterBeta'))return;
const H=WaterEstimate,key='tide-water-beta-history-v1',ns='http://www.w3.org/2000/svg';
let current=null,selected=-1,target='start',busy=false,consent=false,generation=0;
function name(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function svgEl(tag,attr){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attr))n.setAttribute(k,String(v));return n}
function formatTime(t){return new Date(t+8*3600000).toISOString().slice(0,16).replace('T',' ')}
function stamp(i){return current.series.start+i*H.STEP}
function readHistory(){try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x.filter(r=>r&&Number.isFinite(r.start)&&Number.isFinite(r.end)&&Number.isFinite(r.volume)&&r.kind==='引水估算'):[]}catch(e){return []}}
function writeHistory(rows){try{localStorage.setItem(key,JSON.stringify(rows));return true}catch(e){return false}}
function status(t){el('waterBetaStatus').textContent=t}
function volumeGrid(parent,calc){parent.replaceChildren();const fields=[['开闸时长',Math.round(calc.hours*60)+' 分钟'],['开闸前内河稳定水位',calc.low.toFixed(2)+' m'],['内河最高水位',calc.high.toFixed(2)+' m'],['平均流量（估算）',calc.flow.toFixed(1)+' m³/s'],['水位差',calc.difference.toFixed(2)+' m'],['累积引水量（估算）',calc.volume.toFixed(1)+' 万m³']];for(const [label,value]of fields){let d=name('div');d.append(name('small',label),name('strong',value));parent.append(d)}}
function renderHistory(){let h=readHistory(),summary=el('waterBetaSummary'),list=el('waterBetaHistory');summary.replaceChildren();list.replaceChildren();
 if(!h.length){list.append(name('p','还没有本机保存的估算记录。','waterMuted'));return}
 for(const d of H.aggregate(h)){summary.append(name('div',d.date+' · '+d.count+' 潮 · 合计约 '+d.volume.toFixed(1)+' 万m³','waterHistoryRow'))}
 for(const r of h.slice().reverse()){let row=name('div',undefined,'waterHistoryRow'),p=name('p',formatTime(r.start)+' — '+formatTime(r.end)+'\n约 '+r.volume.toFixed(1)+' 万m³ '+(r.confirmed?'（已核对时间）':'（未核对时间）'));p.style.whiteSpace='pre-line';let del=name('button','删除该记录');del.type='button';del.onclick=()=>{if(!consent||!window.confirm('确定删除这条本机估算记录？'))return;const remaining=readHistory().filter(x=>!(x.start===r.start&&x.end===r.end));if(writeHistory(remaining))renderHistory();else status('未能保存删除操作，请检查存储权限。')};row.append(p,del);list.append(row)}
}
function cleanCurrent(){current=null;selected=-1;el('waterBetaResults').hidden=true;el('waterBetaCorrection').hidden=true;el('waterBetaEvents').replaceChildren();el('waterBetaGraph').replaceChildren();el('waterBetaFile').value='';el('waterBetaConfirmed').checked=false}
function lock(){consent=false;generation++;busy=false;cleanCurrent();el('waterBetaRisk').hidden=false;el('waterBetaWorkspace').hidden=true;el('waterBetaFile').disabled=true;el('waterBetaChoose').disabled=true;el('waterBetaHistory').replaceChildren();el('waterBetaSummary').replaceChildren();status('等待识别。首次使用需要联网加载本机识别组件。')}
function open(){lock();page('waterBeta')}
el('waterBetaOpen').onclick=open;
el('waterBetaBack').onclick=()=>{lock();page('home')};
el('waterBetaDecline').onclick=()=>{lock();page('home')};
el('waterBetaLock').onclick=()=>{lock();window.scrollTo(0,0)};
document.addEventListener('tide:pagechange',e=>{if(e.detail!=='waterBeta')lock()});
el('waterBetaTrend').onclick=()=>{if(consent)el('waterOpen').click()};
el('waterBetaConsent').onclick=()=>{if(busy||el('waterBeta').hidden)return;consent=true;el('waterBetaRisk').hidden=true;el('waterBetaWorkspace').hidden=false;el('waterBetaFile').disabled=false;el('waterBetaChoose').disabled=false;renderHistory();window.scrollTo(0,0)};
el('waterBetaChoose').onclick=()=>{if(!consent||busy||el('waterBeta').hidden)return;el('waterBetaFile').value='';el('waterBetaFile').click()};
el('waterBetaFile').onchange=async()=>{const file=el('waterBetaFile').files&&el('waterBetaFile').files[0];if(!consent||busy||el('waterBeta').hidden||!file){el('waterBetaFile').value='';return}const run=++generation;busy=true;el('waterBetaChoose').disabled=true;el('waterBetaFile').disabled=true;cleanCurrent();status('开始本机识别…');try{const r=await WaterOCR.analyze(file,t=>{if(run===generation&&consent)status(t)});if(run!==generation||!consent)return;current=r;renderEvents();status(r.events.length?'识别完成 · 测试估算，须自行核对实际开关闸记录。':'没有识别到完整的疑似引水过程；不代表没有引排水。');}catch(e){if(run===generation&&consent)status('未能计算：'+(e&&e.message||'图片不受支持'))}finally{if(run===generation&&consent){busy=false;el('waterBetaChoose').disabled=false;el('waterBetaFile').disabled=false;el('waterBetaFile').value=''}}};
function renderEvents(){el('waterBetaResults').hidden=false;let list=el('waterBetaEvents');list.replaceChildren();el('waterBetaMeta').textContent='识别范围 '+formatTime(current.series.start)+' 至 '+formatTime(stamp(287))+' · 一天截图（年份按当前日期推断） · '+current.meta.missing.reduce((a,b)=>a+b,0)+' 个遮挡补点（估算）';
 if(!current.events.length){list.append(name('p','未识别到完整候选过程，不计入历史。','waterMuted'));return}
 current.events.forEach((e,i)=>{let row=name('div',undefined,'waterEvent');let h=name('h4','第 '+(i+1)+' 潮 · 疑似引水');let time=name('p',formatTime(stamp(e.start))+' — '+formatTime(stamp(e.end)));let calc=name('div',undefined,'waterVolumeGrid');volumeGrid(calc,e);let hint=name('p',e.review?'时间待复核，曲线不能证明实际开关闸或开度。':'候选估算，尚未经现场精度验证。','waterAlert');if(e.changes.length)hint.textContent+=' 发现可能的走势变化点，不认定真实开度。';let view=name('button','查看、修正及保存');view.type='button';view.onclick=()=>select(i);row.append(h,time,calc,hint,view);list.append(row)});
 selected=-1;el('waterBetaCorrection').hidden=true
}
function select(i){if(!consent||!current)return;selected=i;let e=current.events[i];el('waterBetaCorrection').hidden=false;el('waterBetaStartRange').value=e.start;el('waterBetaEndRange').value=e.end;el('waterBetaConfirmed').checked=false;target='start';updateTarget();redraw();el('waterBetaCorrection').scrollIntoView({block:'nearest'})}
function updateTarget(){el('waterBetaPickStart').setAttribute('aria-pressed',String(target==='start'));el('waterBetaPickEnd').setAttribute('aria-pressed',String(target==='end'))}
el('waterBetaPickStart').onclick=()=>{target='start';updateTarget()};el('waterBetaPickEnd').onclick=()=>{target='end';updateTarget()};
function selectedTimes(){let s=Number(el('waterBetaStartRange').value),e=Number(el('waterBetaEndRange').value);return [s,e]}
function redraw(){if(!consent||!current||selected<0)return;let [s,e]=selectedTimes();let a=current.series.inner,b=current.series.outer,svg=el('waterBetaGraph');svg.replaceChildren();
 el('waterBetaStartLabel').textContent=formatTime(stamp(s));el('waterBetaEndLabel').textContent=formatTime(stamp(e));
 const min=Math.floor(Math.min(...a,...b)*2)/2,max=Math.ceil(Math.max(...a,...b)*2)/2,y=v=>10+110*(max-v)/Math.max(.1,max-min),x=i=>28+i*280/287;
 for(let k=0;k<=4;k++){const v=min+(max-min)*k/4,yy=y(v);svg.append(svgEl('line',{x1:28,x2:308,y1:yy,y2:yy,stroke:'var(--chart-grid)',opacity:.55}));const t=svgEl('text',{x:2,y:yy+3,fill:'currentColor','font-size':9});t.textContent=v.toFixed(1);svg.append(t)}
 if(e>s)svg.append(svgEl('rect',{x:x(s),y:10,width:x(e)-x(s),height:110,fill:'#278aa7',opacity:.12}));
 for(const [arr,color]of [[a,'#dc163d'],[b,'#25a848']])svg.append(svgEl('polyline',{points:arr.map((v,i)=>x(i).toFixed(2)+','+y(v).toFixed(2)).join(' '),fill:'none',stroke:color,'stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round'}));
 for(const [i,label,color] of [[s,'开','#1673aa'],[e,'关','#b9600c']]){svg.append(svgEl('line',{x1:x(i),x2:x(i),y1:7,y2:121,stroke:color,'stroke-width':2}));const t=svgEl('text',{x:Math.max(12,Math.min(304,x(i)-6)),y:8,fill:color,'font-size':10});t.textContent=label;svg.append(t)}
 for(const [i,align]of [[0,'start'],[287,'end']]){let t=svgEl('text',{x:x(i),y:138,'text-anchor':align,fill:'currentColor','font-size':10});t.textContent=formatTime(stamp(i)).slice(5);svg.append(t)}
 const calc=H.estimate(current.series,s,e);let out=el('waterBetaRecalc');if(calc){volumeGrid(out,calc);el('waterBetaSave').disabled=false}else{out.textContent='请选择有效开关闸时段。';el('waterBetaSave').disabled=true}
}
for(const id of ['waterBetaStartRange','waterBetaEndRange'])el(id).oninput=()=>{el('waterBetaConfirmed').checked=false;redraw()};
el('waterBetaGraph').addEventListener('click',ev=>{if(!consent||!current||selected<0)return;const rect=ev.currentTarget.getBoundingClientRect(),coord=(ev.clientX-rect.left)*320/rect.width;if(coord<21||coord>313)return;const i=Math.max(0,Math.min(287,Math.round((coord-28)/280*287)));el(target==='start'?'waterBetaStartRange':'waterBetaEndRange').value=i;el('waterBetaConfirmed').checked=false;redraw()});
el('waterBetaSave').onclick=()=>{if(!consent||!current||selected<0)return;let [start,end]=selectedTimes(),e=current.events[selected],r=H.record(current.series,{...e,start,end,confirmed:el('waterBetaConfirmed').checked});if(!r)return;try{let list=H.mergeHistory(readHistory(),r);if(!writeHistory(list)){status('浏览器未允许保存，本次估算未记入历史。');return}renderHistory();status('这次估算已保存在本机，不重复计入同一潮。')}catch(e){status(e.message)}};
})();
