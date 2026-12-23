/* User-selected screenshots are decoded locally. No image data is saved or uploaded. */
(function(){
'use strict';
const el=id=>document.getElementById(id);
if(!el('waterBeta'))return;
const H=WaterEstimate,key='tide-water-beta-history-v1',ns='http://www.w3.org/2000/svg';
let current=null,selected=-1,target='start',busy=false,consent=false,generation=0,graphL=0,graphR=287;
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
function cleanCurrent(){current=null;selected=-1;el('waterBetaResults').hidden=true;el('waterBetaCorrection').hidden=true;el('waterBetaEvents').replaceChildren();el('waterBetaAnchors').hidden=true;el('waterBetaAnchors').replaceChildren();el('waterBetaTideSummary').hidden=true;el('waterBetaTideSummary').replaceChildren();el('waterBetaGraph').replaceChildren();el('waterBetaFile').value='';el('waterBetaConfirmed').checked=false}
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
el('waterBetaFile').onchange=async()=>{const file=el('waterBetaFile').files&&el('waterBetaFile').files[0];if(!consent||busy||el('waterBeta').hidden||!file){el('waterBetaFile').value='';return}const run=++generation;busy=true;el('waterBetaChoose').disabled=true;el('waterBetaFile').disabled=true;cleanCurrent();status('开始本机识别…');try{const r=await WaterOCR.analyze(file,t=>{if(run===generation&&consent)status(t)});if(run!==generation||!consent)return;current=r;renderEvents();status(r.events.length?(r.meta.days===3?'三天图候选识别完成 · 低精度试验，尚未验证自动水量。':'识别完成 · 测试估算，须自行核对实际开关闸记录。'):'没有识别到完整的疑似引水过程；不代表没有引排水。');}catch(e){if(run===generation&&consent)status('未能计算：'+(e&&e.message||'图片不受支持'))}finally{if(run===generation&&consent){busy=false;el('waterBetaChoose').disabled=false;el('waterBetaFile').disabled=false;el('waterBetaFile').value=''}}};
function renderEvents(){
 el('waterBetaResults').hidden=false;const list=el('waterBetaEvents'),multi=current.meta.days===3,n=current.series.inner.length;list.replaceChildren();
 el('waterBetaMeta').textContent='识别范围 '+formatTime(current.series.start)+' 至 '+formatTime(stamp(n-1))+' · '+(multi?'三天':'一天')+'截图（年份按当前日期推断） · '+current.meta.missing.reduce((a,b)=>a+b,0)+(multi?' 个图像缺失列':' 个遮挡补点')+'（估算）';
 const summary=el('waterBetaTideSummary');summary.hidden=false;summary.textContent='识别到 '+current.events.length+' 个候选潮次：完整疑似引水 '+current.events.filter(e=>e.kind==='引水估算'||e.kind==='candidate').length+'，边缘 '+current.events.filter(e=>e.kind==='partial').length+'，无明显引水响应 '+current.events.filter(e=>e.kind==='noResponse').length+'，走势不明确 '+current.events.filter(e=>e.kind==='unclear').length+'。不是实测开关闸记录。';
 const anchor=el('waterBetaAnchors');anchor.replaceChildren();anchor.hidden=!multi;if(multi){const a=current.meta.anchors||[];anchor.append(name('strong','历史水位表辅助校验'),name('p',a.length?'识别 '+current.meta.tableCount+' 行完整历史表；'+a.length+' 个统计点在时间范围内。':'截图没有可核验的对应历史水位表，不强行校准。','waterMuted'));for(const q of a){anchor.append(name('p',formatTime(q.stamp)+' · '+q.kind+' '+q.table.toFixed(2)+' m · '+q.status,q.status==='待复核'?'waterAlert':'waterMuted'))}}
 if(!current.events.length){list.append(name('p','未识别到候选过程，不计入历史。','waterMuted'));return}
 current.events.forEach((e,i)=>{
  let row=name('div',undefined,'waterEvent');row.dataset.kind=e.kind;
  const head='第 '+(i+1)+' 潮 · ';
  if(e.kind==='noResponse'||e.kind==='unclear'){row.append(name('h4',head+(e.kind==='noResponse'?'无明显引水响应':'走势待复核')),name('p','疑似潮峰 '+formatTime(stamp(e.peak))),name('p',e.reason,'waterAlert'));if(e.kind==='noResponse')row.append(name('p','长江约 '+e.riverPeak.toFixed(2)+' m · 同时内河约 '+e.innerAtPeak.toFixed(2)+' m','waterMuted'));list.append(row);return}
  if(e.kind==='partial'){row.append(name('h4',head+'边缘潮次 · 数据不完整'),name('p',e.start===null?'疑似关闸 '+formatTime(stamp(e.end)):'疑似开闸 '+formatTime(stamp(e.start))),name('p',e.reason+'；缺失时间不补造，不估算水量，不计入历史。','waterAlert'));list.append(row);return}
  row.append(name('h4',head+'疑似引水'),name('p',formatTime(stamp(e.start))+' — '+formatTime(stamp(e.end))));
  if(multi){let h=WaterMulti.matchHistory(e,current.series,readHistory());row.append(name('p','三天图时间仅为候选，尚未完成自动水量精度验证。','waterAlert'));if(h)row.append(name('p','对应本机已核对时间的一天图记录：约 '+h.volume.toFixed(1)+' 万m³。仅引用，不重复累计。','waterMuted'));else row.append(name('p','暂不自动估算水量。复核实际起止时间后可进行粗略试算（不计入历史）。','waterMuted'))}
  else{let calc=name('div',undefined,'waterVolumeGrid');volumeGrid(calc,e);row.append(calc);let hint=name('p',e.review?'时间待复核，曲线不能证明实际开关闸或开度。':'候选估算，尚未经现场精度验证。','waterAlert');if(e.changes?.length)hint.textContent+=' 发现可能的走势变化点，不认定真实开度。';row.append(hint)}
  let view=name('button',multi?'查看候选与复核时间':'查看、修正及保存');view.type='button';view.onclick=()=>select(i);row.append(view);list.append(row);
 });
 selected=-1;el('waterBetaCorrection').hidden=true
}
function select(i){if(!consent||!current)return;const e=current.events[i];if(!Number.isInteger(e.start)||!Number.isInteger(e.end))return;selected=i;const multi=current.meta.days===3,n=current.series.inner.length;graphL=multi?Math.max(0,e.start-24):0;graphR=multi?Math.min(n-1,e.end+24):n-1;const l=el('waterBetaStartRange'),r=el('waterBetaEndRange');l.min=graphL;l.max=graphR-1;r.min=graphL+1;r.max=graphR;l.value=e.start;r.value=e.end;el('waterBetaCorrection').hidden=false;el('waterBetaConfirmed').checked=false;target='start';updateTarget();redraw();el('waterBetaCorrection').scrollIntoView({block:'nearest'})}
function updateTarget(){el('waterBetaPickStart').setAttribute('aria-pressed',String(target==='start'));el('waterBetaPickEnd').setAttribute('aria-pressed',String(target==='end'))}
el('waterBetaPickStart').onclick=()=>{target='start';updateTarget()};el('waterBetaPickEnd').onclick=()=>{target='end';updateTarget()};
function selectedTimes(){let s=Number(el('waterBetaStartRange').value),e=Number(el('waterBetaEndRange').value);return [s,e]}
function redraw(){if(!consent||!current||selected<0)return;let [s,e]=selectedTimes();let a=current.series.inner,b=current.series.outer,svg=el('waterBetaGraph');svg.replaceChildren();
 el('waterBetaStartLabel').textContent=formatTime(stamp(s));el('waterBetaEndLabel').textContent=formatTime(stamp(e));
 const min=Math.floor(Math.min(...a,...b)*2)/2,max=Math.ceil(Math.max(...a,...b)*2)/2,y=v=>10+110*(max-v)/Math.max(.1,max-min),x=i=>28+(i-graphL)*280/(graphR-graphL);
 for(let k=0;k<=4;k++){const v=min+(max-min)*k/4,yy=y(v);svg.append(svgEl('line',{x1:28,x2:308,y1:yy,y2:yy,stroke:'var(--chart-grid)',opacity:.55}));const t=svgEl('text',{x:2,y:yy+3,fill:'currentColor','font-size':9});t.textContent=v.toFixed(1);svg.append(t)}
 if(e>s)svg.append(svgEl('rect',{x:x(s),y:10,width:x(e)-x(s),height:110,fill:'#278aa7',opacity:.12}));
 for(const [arr,color]of [[a,'#dc163d'],[b,'#25a848']])svg.append(svgEl('polyline',{points:arr.slice(graphL,graphR+1).map((v,i)=>x(i+graphL).toFixed(2)+','+y(v).toFixed(2)).join(' '),fill:'none',stroke:color,'stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round'}));
 for(const [i,label,color] of [[s,'开','#1673aa'],[e,'关','#b9600c']]){svg.append(svgEl('line',{x1:x(i),x2:x(i),y1:7,y2:121,stroke:color,'stroke-width':2}));const t=svgEl('text',{x:Math.max(12,Math.min(304,x(i)-6)),y:8,fill:color,'font-size':10});t.textContent=label;svg.append(t)}
 for(const [i,align]of [[graphL,'start'],[graphR,'end']]){let t=svgEl('text',{x:x(i),y:138,'text-anchor':align,fill:'currentColor','font-size':10});t.textContent=formatTime(stamp(i)).slice(5);svg.append(t)}
 const multi=current.meta.days===3,checked=el('waterBetaConfirmed').checked,calc=multi?(checked?WaterMulti.preview(current.series,s,e):null):H.estimate(current.series,s,e);let out=el('waterBetaRecalc');el('waterBetaSave').hidden=multi;if(calc){volumeGrid(out,calc);if(multi){const label=name('p','三天图粗略试算，精度未验证，不保存或计入历史。','waterAlert');label.style.gridColumn='1/-1';out.prepend(label)}el('waterBetaSave').disabled=multi}else{out.textContent=multi&&!checked?'须先核对实际开、关闸记录才显示粗略试算。':'请选择有效开关闸时段。';el('waterBetaSave').disabled=true}
}
for(const id of ['waterBetaStartRange','waterBetaEndRange'])el(id).oninput=()=>{el('waterBetaConfirmed').checked=false;redraw()};
el('waterBetaConfirmed').onchange=redraw;
el('waterBetaGraph').addEventListener('click',ev=>{if(!consent||!current||selected<0)return;const rect=ev.currentTarget.getBoundingClientRect(),coord=(ev.clientX-rect.left)*320/rect.width;if(coord<21||coord>313)return;const i=Math.max(graphL,Math.min(graphR,Math.round(graphL+(coord-28)/280*(graphR-graphL))));el(target==='start'?'waterBetaStartRange':'waterBetaEndRange').value=i;el('waterBetaConfirmed').checked=false;redraw()});
el('waterBetaSave').onclick=()=>{if(!consent||!current||selected<0||current.meta.days!==1)return;let [start,end]=selectedTimes(),e=current.events[selected],r=H.record(current.series,{...e,start,end,confirmed:el('waterBetaConfirmed').checked});if(!r)return;try{let list=H.mergeHistory(readHistory(),r);if(!writeHistory(list)){status('浏览器未允许保存，本次估算未记入历史。');return}renderHistory();status('这次估算已保存在本机，不重复计入同一潮。')}catch(e){status(e.message)}};
})();
