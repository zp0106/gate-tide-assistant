/* User-selected screenshots are decoded locally. No image data is saved or uploaded. */
(function(){
'use strict';
const el=id=>document.getElementById(id);
if(!el('waterBeta'))return;
const H=WaterEstimate,key='tide-water-beta-history-v1',ns='http://www.w3.org/2000/svg';
let current=null,selected=-1,target='start',busy=false,consent=false,generation=0,graphL=0,graphR=287,mode='day',pending={},pendingMultiFile=null,pendingFailureFile=null;
function name(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function svgEl(tag,attr){const n=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attr))n.setAttribute(k,String(v));return n}
function formatTime(t){return new Date(t+8*3600000).toISOString().slice(0,16).replace('T',' ')}
function stamp(i){return current.series.start+i*H.STEP}
function timeRows(row,e){
 const pairs=[['疑似开闸',e.start],['疑似关闸',e.end]].filter(q=>Number.isInteger(q[1]));
 const box=name('div',undefined,'waterTideTimes');
 for(const [label,i] of pairs){const full=formatTime(stamp(i)),d=name('div',undefined,'waterTideTime');d.dataset.stamp=full;d.append(name('small',label),name('strong',full.slice(11)),name('span',full.slice(0,10),'waterTideDate'));box.append(d)}
 if(Number.isInteger(e.start)&&Number.isInteger(e.end)){box.append(name('p','疑似历时 '+Math.round((e.end-e.start)*5)+' 分钟','waterMuted'));row.dataset.start=formatTime(stamp(e.start));row.dataset.end=formatTime(stamp(e.end))}
 row.append(box)
}
function readHistory(){try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x.filter(r=>r&&Number.isFinite(r.start)&&Number.isFinite(r.end)&&Number.isFinite(r.volume)&&r.kind==='引水估算'):[]}catch(e){return []}}
function writeHistory(rows){try{localStorage.setItem(key,JSON.stringify(rows));return true}catch(e){return false}}
function status(t){el('waterBetaStatus').textContent=t}
function volumeGrid(parent,calc){parent.replaceChildren();const fields=[['开闸时长',Math.round(calc.hours*60)+' 分钟'],['开闸前内河稳定水位',calc.low.toFixed(2)+' m'],['内河最高水位',calc.high.toFixed(2)+' m'],['平均流量（估算）',calc.flow.toFixed(1)+' m³/s'],['水位差',calc.difference.toFixed(2)+' m'],['累积引水量（估算）',calc.volume.toFixed(1)+' 万m³']];for(const [label,value]of fields){let d=name('div');d.append(name('small',label),name('strong',value));parent.append(d)}}
async function copyText(text,button){
 if(!text)return;let ok=false;
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch{}
 if(!ok){const area=name('textarea');area.value=text;area.readOnly=true;area.style.position='fixed';area.style.left='-9999px';document.body.append(area);area.select();area.setSelectionRange(0,area.value.length);try{ok=document.execCommand('copy')}catch{}area.remove()}
 if(ok){const old=button.textContent;button.textContent='已复制';setTimeout(()=>{if(button.isConnected)button.textContent=old},1800);return}
 let group=button.parentElement,old=group.querySelector('.waterCopyFallback');if(old)old.remove();let area=name('textarea',undefined,'waterCopyFallback');area.value=text;area.readOnly=true;area.rows=7;area.setAttribute('aria-label','请长按并手动复制估算结果');group.append(name('p','自动复制不可用，请长按下方文字复制。','waterMuted'),area);area.focus();area.select()
}
function addCopy(parent,e,c,opts={}){if(!c)return;const text=H.formatCopy(stamp(e.start),stamp(e.end),c,opts);if(!text)return;const button=name('button','复制本潮估算','secondary');button.type='button';button.onclick=()=>copyText(text,button);const box=name('div',undefined,'waterCopyGroup');box.append(button);parent.append(box)}
function renderHistory(){let h=readHistory(),summary=el('waterBetaSummary'),list=el('waterBetaHistory');summary.replaceChildren();list.replaceChildren();
 if(!h.length){list.append(name('p','还没有本机保存的估算记录。','waterMuted'));return}
 for(const d of H.aggregate(h)){summary.append(name('div',d.date+' · '+d.count+' 潮 · 合计约 '+d.volume.toFixed(1)+' 万m³','waterHistoryRow'))}
 for(const r of h.slice().reverse()){let row=name('div',undefined,'waterHistoryRow'),p=name('p',formatTime(r.start)+' — '+formatTime(r.end)+'\n约 '+r.volume.toFixed(1)+' 万m³ '+(r.confirmed?'（已核对时间）':'（未核对时间）'));p.style.whiteSpace='pre-line';let del=name('button','删除该记录');del.type='button';del.onclick=()=>{if(!consent||!window.confirm('确定删除这条本机估算记录？'))return;const remaining=readHistory().filter(x=>!(x.start===r.start&&x.end===r.end));if(writeHistory(remaining))renderHistory();else status('未能保存删除操作，请检查存储权限。')};row.append(p,del);list.append(row)}
}
function cleanCurrent(){current=null;selected=-1;el('waterBetaResults').hidden=true;el('waterBetaCorrection').hidden=true;el('waterBetaEvents').replaceChildren();el('waterBetaAnchors').hidden=true;el('waterBetaAnchors').replaceChildren();el('waterBetaTideSummary').hidden=true;el('waterBetaTideSummary').replaceChildren();el('waterBetaGraph').replaceChildren();el('waterBetaFile').value='';el('waterBetaConfirmed').checked=false}
function lock(){consent=false;generation++;busy=false;pending={};pendingMultiFile=null;pendingFailureFile=null;mode='day';cleanCurrent();updateMode();el('waterBetaRisk').hidden=false;el('waterBetaWorkspace').hidden=true;el('waterBetaFile').disabled=true;el('waterBetaChoose').disabled=true;el('waterBetaHistory').replaceChildren();el('waterBetaSummary').replaceChildren();status('等待识别。首次使用需要联网加载本机识别组件。')}
function open(){if(!window.WaterUnlock?.isUnlocked())return;lock();page('waterBeta')}
document.addEventListener('tide:waterunlock',e=>{if(!e.detail){lock();if(!el('waterBeta').hidden)page('home')}});
el('waterBetaOpen').onclick=open;
el('waterBetaBack').onclick=()=>{lock();page('home')};
el('waterBetaDecline').onclick=()=>{lock();page('home')};
el('waterBetaLock').onclick=()=>{lock();window.scrollTo(0,0)};
document.addEventListener('tide:pagechange',e=>{if(e.detail!=='waterBeta')lock()});
el('waterBetaTrend').onclick=()=>{if(consent)el('waterOpen').click()};
el('waterBetaConsent').onclick=()=>{if(busy||el('waterBeta').hidden||!window.WaterUnlock?.isUnlocked())return;consent=true;el('waterBetaRisk').hidden=true;el('waterBetaWorkspace').hidden=false;el('waterBetaFile').disabled=false;el('waterBetaChoose').disabled=false;renderHistory();window.scrollTo(0,0)};
function updateMode(){
 const pair=mode==='pair';el('waterModeDay').setAttribute('aria-pressed',String(!pair));el('waterModePair').setAttribute('aria-pressed',String(pair));
 el('waterBetaFile').multiple=pair;el('waterBetaChoose').textContent=pair?'选择一天图和三天图':'选择一天图并识别';
 el('waterModeNote').textContent=pair?'上传同一时段的一天图和三天图，可一次选择两张，也可分次上传。双图相互核验并提供参考估算；需要更准确的估算，请使用一天图。':'上传一张一天趋势图，逐潮对照两种判断；明显分歧请复核。';
 el('waterResearchNotice').hidden=!pair;el('waterModeDay').disabled=busy;el('waterModePair').disabled=busy
}
function changeMode(m){if(!consent||busy||m===mode)return;generation++;mode=m;pending={};pendingMultiFile=null;pendingFailureFile=null;cleanCurrent();updateMode();status('等待选择截图。')}
el('waterModeDay').onclick=()=>changeMode('day');el('waterModePair').onclick=()=>changeMode('pair');
el('waterBetaChoose').onclick=()=>{if(!consent||busy||el('waterBeta').hidden)return;el('waterBetaFile').value='';el('waterBetaFile').click()};
el('waterBetaFile').onchange=async()=>{
 const files=Array.from(el('waterBetaFile').files||[]);
 if(!consent||busy||el('waterBeta').hidden||!files.length){el('waterBetaFile').value='';return}
 if(files.length>(mode==='pair'?2:1)){status('请选择所需的一张一天图和一张三天图。');el('waterBetaFile').value='';return}
 const selectedMode=mode,run=++generation;busy=true;updateMode();el('waterBetaChoose').disabled=true;el('waterBetaFile').disabled=true;
 cleanCurrent();status('开始本机识别…');
 try{
  for(let i=0;i<files.length;i++){
   let r;
   try{r=await WaterOCR.analyze(files[i],t=>{if(run===generation&&consent)status((selectedMode==='pair'?'第 '+(i+1)+' 张：':'')+t)},Date.now(),selectedMode==='pair'?pending.day?.meta.geometry:null)}
   catch(err){if(selectedMode!=='pair')throw err;if(run!==generation||!consent)return;pendingFailureFile=files[i];continue}
   if(run!==generation||!consent)return;
   if(selectedMode==='day'){if(r.meta.days!==1)throw Error('当前是一天估算；如需三天综合估算，请切换方式并上传两张图');current=r}
   else{pending[r.meta.days===1?'day':'multi']=r;if(r.meta.days===3)pendingMultiFile=files[i]}
  }
  if(selectedMode==='pair'){
   if(pending.day&&!pending.multi&&pendingFailureFile){
    const f=pendingFailureFile;pendingFailureFile=null;status('使用一天图的独立刻度协助复核另一张截图…');
    const r=await WaterOCR.analyze(f,t=>{if(run===generation&&consent)status(t)},Date.now(),pending.day.meta.geometry);
    if(run!==generation||!consent)return;if(r.meta.days!==3)throw Error('第二张必须是三天图');pending.multi=r;pendingMultiFile=f
   }
   if(!pending.day||!pending.multi){status(pending.day?'已识别一天图，请继续选择三天图。':pending.multi?'已识别三天图，请继续选择同时间段的一天图。':'截图暂未识别，请优先上传清晰的一天图再复核三天图。');return}
   if(pendingMultiFile&&WaterPair.shouldTryGeometry(pending.day,pending.multi)){
    status('双图复核三天图坐标…');try{const alt=await WaterOCR.analyze(pendingMultiFile,t=>{if(run===generation&&consent)status('双图坐标复核：'+t)},Date.now(),pending.day.meta.geometry);if(run!==generation||!consent)return;pending.multi=WaterPair.chooseGeometry(pending.day,pending.multi,alt)}catch(e){/* Retain original candidate; alternate must independently validate. */}
   }
   if(run!==generation||!consent)return;status('正在进行双图本机参考推算…');try{await WaterResearch.load();if(run!==generation||!consent)return;current=WaterResearch.combine(pending.day,pending.multi,WaterPair);try{current=WaterCrosscheck.attach(pending.day,pending.multi,current,WaterResearch,WaterMulti)}catch(err){current.meta.crosscheckFallback=true}}catch(err){if(run!==generation||!consent)return;current=WaterPair.combine(pending.day,pending.multi);current.meta.researchFallback=true}
   // A matched one-day observation is the clearer source for a complete early-close trial.
   const offset=(pending.day.series.start-current.series.start)/H.STEP;
   current.events=current.events.map(e=>{if(e.kind!=='earlyClose'||!['day-overlap','day-only'].includes(e.source)||!Number.isInteger(offset))return e;const trial=H.trialForEarly(pending.day.series,{kind:'earlyClose',start:e.start-offset,end:e.end-offset});return trial?{...e,dayEarlyTrial:trial}:e});pending={};pendingMultiFile=null;pendingFailureFile=null
  }
  renderEvents();status(current.events.length?(current.meta.paired?'双图交叉校验完成 · 测试参考，实际时间和水量精度未验证。':'识别完成 · 测试估算，须自行核对实际开关闸记录。'):'没有识别到完整的疑似引水过程；不代表没有引排水。')
 }catch(e){if(run===generation&&consent){if(selectedMode==='pair'){pending={};pendingMultiFile=null;pendingFailureFile=null;}status('未能计算：'+(e&&e.message||'图片不受支持'))}}
 finally{if(run===generation&&consent){busy=false;updateMode();el('waterBetaChoose').disabled=false;el('waterBetaFile').disabled=false;el('waterBetaFile').value=''}}
};
updateMode();
function appendCrosscheck(row,e){
 const c=e.crosscheck;if(!c||!Number.isFinite(c.a)||!Number.isFinite(c.b)||!Number.isFinite(c.difference))return;
 // Existing withheld/warning cases remain withheld. No replacement of the
 // original reference estimate and no addition to history.
 const box=name('div',undefined,'waterTrialRange waterCrosscheck');box.dataset.status=c.status;
 box.append(name('small','双算法交叉校验 · 本潮参考'),name('p','A 正式算法：约 '+c.a.toFixed(1)+' 万m³'),name('p','B 第三轮算法：约 '+c.b.toFixed(1)+' 万m³'),name('strong','两套差异 '+c.difference.toFixed(1)+'%'));
 box.append(name('p',c.status==='conflict'?'⚠ 本潮水量估算分歧较大（超过15%），请重点复核开关闸时间和一天图；暂不自动选取任何一套。':'两套估量接近，暂保留正式算法参考结果；仍不代表实际准确。',c.status==='conflict'?'waterAlert':'waterMuted'));
 box.append(name('small','差异是两估量之间的差值占较大估量的比例，不是实测误差。'));
 row.append(box)
}
function appendDayCheck(row,c){
 if(!c)return;
 const box=name('div',undefined,'waterTrialRange waterDayCrosscheck');box.dataset.status=c.status;
 box.append(name('small','一天图双算法交叉校验 · 本潮参考'));
 if(c.status==='unavailable'){box.append(name('p','⚠ '+c.reason+'；本潮无法完成双算法互证，请核对台账。','waterAlert'));row.append(box);return}
 for(const [label,q] of [['A 正式算法',c.a],['B 新候选边界模型',c.b]]){
  box.append(name('p',label+'：'+formatTime(stamp(q.start)).slice(11)+' – '+formatTime(stamp(q.end)).slice(11)+' · 约 '+q.volume.toFixed(1)+' 万m³'+(q.early?'（疑似提前关闸）':'')));
 }
 box.append(name('strong','开闸差 '+c.startMinutes+' 分钟 · 关闸差 '+c.endMinutes+' 分钟 · 水量差 '+c.difference.toFixed(1)+'%'));
 box.append(name('p',c.status==='conflict'?'⚠ 两套判断有明显分歧'+(c.typeConflict?'（疑似提前关闸判断不同）':'')+'，请优先复核本潮实际开关闸时间。原估算不自动更换。':'两套结果接近，仍保留原估算；不代表已经核实准确。',c.status==='conflict'?'waterAlert':'waterMuted'));
 box.append(name('small','两套算法共用截图、基础识别与公式；B独立估计边界修正，差异不是实际误差。'));
 row.append(box)
}
// Third reference: visible only within the already risk-gated estimator.
function appendTideReference(row,e,dayB){
 if(!window.WaterTideReference)return;
 const v=WaterTideReference.compare(current.series,e,dayB?.b);if(!v)return;
 const box=name('div',undefined,'waterTrialRange waterTideReference');
 const diff=q=>q.minutes===0?'相同':(q.minutes<0?'提前 ':'推后 ')+Math.abs(q.minutes)+' 分钟';
 const line=(label,q)=>label+'：'+q.ref.date+' '+q.ref.time+'（'+q.ref.lunar+'；疑似开闸'+diff(q)+'）';
 box.append(name('small','第三路 · 九曲河经验潮时表（2019年历史参考）'),name('p',line(v.b?'A 正式算法':'识别结果',v.a)));
 if(v.b)box.append(name('p',line('B 候选算法',v.b)));
 if(v.b&&!v.sameCycle)box.append(name('p','⚠ A/B 对应不同参考潮时，建议复核潮次归属。','waterAlert'));
 if(Math.abs(v.a.minutes)>90||(v.b&&Math.abs(v.b.minutes)>90))box.append(name('p','⚠ 与历史经验潮时相隔90分钟以上，建议结合实际曲线及台账复核。','waterAlert'));
 box.append(name('small','仅为时段参照，原表未注明潮时定义，可能随河道及水情变化；差值不是实际开闸误差。不自动改时间、水量或历史记录，不作为现场开闸依据。'));
 row.append(box)
}
function renderEvents(){
 el('waterBetaResults').hidden=false;const list=el('waterBetaEvents'),multi=current.meta.days===3,n=current.series.inner.length;list.replaceChildren();
 el('waterBetaMeta').textContent='识别范围 '+formatTime(current.series.start)+' 至 '+formatTime(stamp(n-1))+' · '+(multi?'三天':'一天')+'截图（年份按当前日期推断） · '+current.meta.missing.reduce((a,b)=>a+b,0)+(multi?' 个图像缺失列':' 个遮挡补点')+'（估算）'+(current.meta.axisRepaired?' · 已按时间刻度交叉校准':'')+(current.meta.axisRepairedFromDay?' · 双图坐标复核':'')+(current.meta.dayVerifiedAxis?' · 一天图辅助核验水位刻度':'')+(current.meta.relaxedTrace?' · 压缩图备用识别，精度有限':'')+(Number.isInteger(current.series.edgeOverlapStart)?' · 末端重叠补点不用于判断关闸':'');
 let dayCheck=null;
 if(!multi){try{dayCheck=WaterDayCrosscheck.compare(current,H,WaterMulti)}catch(err){/* keep original results if comparison fails */}}
 const summary=el('waterBetaTideSummary');summary.hidden=false;summary.textContent='识别到 '+current.events.length+' 个候选潮次：完整疑似引水 '+current.events.filter(e=>e.kind==='引水估算'||e.kind==='pairedDay'||e.kind==='candidate').length+'，疑似提前关闸 '+current.events.filter(e=>e.kind==='earlyClose').length+'，边缘 '+current.events.filter(e=>e.kind==='partial').length+'，无明显引水响应 '+current.events.filter(e=>e.kind==='noResponse').length+'，走势不明确 '+current.events.filter(e=>e.kind==='unclear').length+'。不是实测开关闸记录。';
 if(current.meta.paired){if(current.meta.crosscheck){const checks=current.events.filter(e=>e.crosscheck),conflicts=checks.filter(e=>e.crosscheck.status==='conflict');summary.append(name('p','双算法：已对照 '+checks.length+' 潮，'+conflicts.length+' 潮估量差异超过15%；本次仍仅供参考。',conflicts.length?'waterAlert':'waterMuted'))}else if(current.meta.crosscheckFallback)summary.append(name('p','双算法对照未完成，保留原参考结果。','waterAlert'));const q=current.meta.pairQuality;summary.append(name('p','双图重叠范围：'+formatTime(current.meta.overlapStart)+' 至 '+formatTime(current.meta.overlapEnd)+'。内河/长江水位平均差 '+(q.innerMean*100).toFixed(2)+' / '+(q.outerMean*100).toFixed(2)+' cm。仅重叠区可用一天图校验。','waterMuted'));if(current.meta.researchFallback||!current.meta.research)summary.append(name('p','本次使用原有保守识别，未应用新双图参考算法，请以一天图为准。','waterAlert'));const st=current.meta.boundaryStress;summary.append(name('p',st?'重叠潮次边界差异和图像分辨率用于全图试算敏感性检查：开闸 ±'+(st.startSamples*5)+'分钟，关闸 ±'+(st.endSamples*5)+'分钟。不是实际时间误差上限。':'没有可对照的完整潮次，未重叠区仅展示时间候选。','waterMuted'));const conflicts=current.events.filter(e=>e.source==='pair-conflict').length;if(conflicts)summary.append(name('p',conflicts+' 个潮次两图存在分歧，不自动估算。','waterAlert'))}
 if(!multi){if(dayCheck){const complete=dayCheck.checks.filter(c=>c.status!=='unavailable'),conflicts=complete.filter(c=>c.status==='conflict');summary.append(name('p','一天图双算法：已对照 '+complete.length+' 潮，'+conflicts.length+' 潮明显分歧；'+(dayCheck.checks.length-complete.length)+' 潮无法完整对照。',conflicts.length?'waterAlert':'waterMuted'));if(dayCheck.unmatched)summary.append(name('p','另有 '+dayCheck.unmatched+' 个走势候选未能与原潮次对应，请复核；不新增自动水量。','waterAlert'))}else summary.append(name('p','本次双算法对照未完成，保留原估算结果。','waterAlert'))}
 const anchor=el('waterBetaAnchors');anchor.replaceChildren();anchor.hidden=!multi;if(multi){const a=current.meta.anchors||[];anchor.append(name('strong','历史水位表辅助校验'),name('p',a.length?'识别 '+current.meta.tableCount+' 行完整历史表；'+a.length+' 个统计点在时间范围内。':'截图没有可核验的对应历史水位表，不强行校准。','waterMuted'));for(const q of a){anchor.append(name('p',formatTime(q.stamp)+' · '+q.kind+' '+q.table.toFixed(2)+' m · '+q.status,q.status==='待复核'?'waterAlert':'waterMuted'))}}
 if(!current.events.length){list.append(name('p','未识别到候选过程，不计入历史。','waterMuted'));return}
 current.events.forEach((e,i)=>{
  let row=name('div',undefined,'waterEvent');row.dataset.kind=e.kind;
  const head='第 '+(i+1)+' 潮 · ';
  const sourceText={ 'day-overlap':'双图重叠 · 采用一天图候选', 'day-only':'一天图额外识别 · 三天图未单独识别', 'boundary-check':'部分重叠 · 一天图仅核对一个边界', 'three-only':'三天图候选 · 无完整一天图校验', 'pair-conflict':'双图边界冲突 · 待复核'}[e.source];
  function sourceNote(){if(sourceText)row.append(name('p',sourceText,'waterMuted'));if(e.checkedBoundary)row.append(name('p','一天图可见疑似'+(e.checkedBoundary.key==='start'?'开闸':'关闸')+' '+formatTime(stamp(e.checkedBoundary.index))+'；不补造另一边界。','waterMuted'));appendTideReference(row,e,!multi?dayCheck?.checks[i]:null)}
  if(e.kind==='noResponse'||e.kind==='unclear'){row.append(name('h4',head+(e.kind==='noResponse'?'无明显引水响应':'走势待复核')),name('p','疑似潮峰 '+formatTime(stamp(e.peak))),name('p',e.reason,'waterAlert'));if(e.kind==='noResponse')row.append(name('p','长江约 '+e.riverPeak.toFixed(2)+' m · 同时内河约 '+e.innerAtPeak.toFixed(2)+' m','waterMuted'));sourceNote();list.append(row);return}
  if(e.kind==='partial'){row.append(name('h4',head+'边缘潮次 · 数据不完整'));timeRows(row,e);row.append(name('p',e.reason+'；缺失时间不补造，不估算水量，不计入历史。','waterAlert'));sourceNote();list.append(row);return}
  if(e.kind==='earlyClose'){
   row.append(name('h4',head+'疑似提前关闸 / 异常回落'));timeRows(row,e);sourceNote();
   const dayMatched=multi&&!!e.dayEarlyTrial,c=multi?(e.dayEarlyTrial||WaterMulti.trialForEarly(current.series,e,current.meta)):H.trialForEarly(current.series,e);
   if(c){const grid=name('div',undefined,'waterVolumeGrid');volumeGrid(grid,c);row.append(name('p',dayMatched?'按重叠区一天图读数试算（待复核）':multi?'按三天图疑似起止时间粗略试算（待复核）':'按疑似起止时间自动试算（待复核）','waterAlert'),grid);addCopy(row,e,c,{early:true,multi:multi&&!dayMatched,paired:dayMatched})}
   else row.append(name('p','完整时间或水位证据不足，暂不自动试算。','waterAlert'));
   if(Number.isInteger(e.start)&&Number.isInteger(e.end)&&e.source!=='pair-conflict'){const edit=name('button','查看、修正及重算');edit.type='button';edit.onclick=()=>select(i);row.append(edit)}
   row.append(name('p',(e.reason||'疑似提前关闸，实际状态待核对').replace(/[。；]+$/,'')+(multi?'；三天结果仅供参考，不保存或计入历史。':'；核对实际时间后才可保存。'),'waterAlert'));
   if(!multi)appendDayCheck(row,dayCheck?.checks[i]);list.append(row);return
  }
  if(e.kind==='pairedDay'){row.append(name('h4',head+'疑似引水 · 一天图估算'));timeRows(row,e);sourceNote();const calc=name('div',undefined,'waterVolumeGrid');volumeGrid(calc,e);row.append(calc,name('p','以上为一天图的独立估算，未与实测流量核验；本次综合结果不重复计入历史。','waterAlert'));addCopy(row,e,e,{paired:true});if(Number.isFinite(e.researchVolume)&&e.researchVolume>0){const box=name('div',undefined,'waterTrialRange');box.append(name('small','双图综合参考量（测试）'),name('strong','约 '+e.researchVolume.toFixed(1)+' 万m³'),name('p','两图参考推算，实际误差未验证；需要更准确的估算请优先查看一天图。','waterAlert'));row.append(box);appendCrosscheck(row,e)}list.append(row);return}
  row.append(name('h4',head+(e.researchRecovered?'疑似引水 · 辅助识别':'疑似引水')));timeRows(row,e);sourceNote();
  if(multi){let h=e.source==='pair-conflict'?null:WaterMulti.matchHistory(e,current.series,readHistory());row.append(name('p','三天图时间仅为候选，尚未完成自动水量精度验证。','waterAlert'));if(h)row.append(name('p','对应本机已核对时间的一天图记录：约 '+h.volume.toFixed(1)+' 万m³。仅引用，不重复累计。','waterMuted'));else{const stable=WaterMulti.stability(current.series,e);const q=e.source==='pair-conflict'||!stable?.consistent||current.meta.relaxedTrace?null:current.meta.paired?WaterMulti.pairedSensitivity(current.series,e,current.meta.boundaryStress):WaterMulti.sensitivity(current.series,e);if(q){const range=name('div',undefined,'waterTrialRange');range.append(name('small','候选时间假设试算范围'),name('strong',q.low.toFixed(1)+' ～ '+q.high.toFixed(1)+' 万m³'),name('p',(current.meta.paired?'按重叠区实际边界差异及像素分辨率做 '+q.scenarios+' 种试算；':'起、止各偏移5分钟的九种试算；')+'通过一致性检查并不表示准确。这不是实测水量，也不是实际误差范围。','waterAlert'));row.append(range);appendCrosscheck(row,e)}else row.append(name('p',e.source==='pair-conflict'?'两张图判断不一致，暂不自动显示水量。':current.meta.relaxedTrace?'压缩图备用识别：未覆盖区精度有限，不自动提供水量范围。':stable&&!stable.consistent?'轻微曲线位置变化即出现不同结果，候选不稳定，暂不自动显示水量范围。':'证据不足或受时间偏差影响过大，不自动提供试算范围。','waterAlert'));row.append(name('p','可选：查看并复核候选时间，试算不计入历史。','waterMuted'))}}
  else{let calc=name('div',undefined,'waterVolumeGrid');volumeGrid(calc,e);row.append(calc);let hint=name('p',e.review?'时间待复核，曲线不能证明实际开关闸或开度。':'候选估算，尚未经现场精度验证。','waterAlert');if(e.changes?.length)hint.textContent+=' 发现可能的走势变化点，不认定真实开度。';row.append(hint);addCopy(row,e,e)}
  if(!multi)appendDayCheck(row,dayCheck?.checks[i]);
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
 const multi=current.meta.days===3,early=current.events[selected].kind==='earlyClose',checked=el('waterBetaConfirmed').checked,calc=multi?(checked?WaterMulti.preview(current.series,s,e):null):early?H.trialForEarly(current.series,{kind:'earlyClose',start:s,end:e}):H.estimate(current.series,s,e);let out=el('waterBetaRecalc');const copy=el('waterBetaCopyResult');el('waterBetaSave').hidden=multi;copy.disabled=!calc;copy.onclick=calc?()=>copyText(H.formatCopy(stamp(s),stamp(e),calc,{early,multi,confirmed:checked}),copy):null;
 if(calc){volumeGrid(out,calc);if(multi||early){const label=name('p',multi?'三天图粗略试算，精度未验证，不保存或计入历史。':checked?'疑似提前关闸试算，已核对时间，仍非实测水量。':'疑似提前关闸试算，核对实际起止时间后才可保存。','waterAlert');label.style.gridColumn='1/-1';out.prepend(label)}el('waterBetaSave').disabled=multi||(early&&!checked)}else{out.textContent=multi&&!checked?'须先核对实际开、关闸记录才显示粗略试算。':'请选择有效开关闸时段。';el('waterBetaSave').disabled=true}
}
for(const id of ['waterBetaStartRange','waterBetaEndRange'])el(id).oninput=()=>{el('waterBetaConfirmed').checked=false;redraw()};
el('waterBetaConfirmed').onchange=redraw;
el('waterBetaGraph').addEventListener('click',ev=>{if(!consent||!current||selected<0)return;const rect=ev.currentTarget.getBoundingClientRect(),coord=(ev.clientX-rect.left)*320/rect.width;if(coord<21||coord>313)return;const i=Math.max(graphL,Math.min(graphR,Math.round(graphL+(coord-28)/280*(graphR-graphL))));el(target==='start'?'waterBetaStartRange':'waterBetaEndRange').value=i;el('waterBetaConfirmed').checked=false;redraw()});
el('waterBetaSave').onclick=()=>{if(!consent||!current||selected<0||current.meta.days!==1)return;let [start,end]=selectedTimes(),e=current.events[selected];if(e.kind==='earlyClose'&&(!el('waterBetaConfirmed').checked||!H.trialForEarly(current.series,{kind:'earlyClose',start,end})))return;let r=H.record(current.series,{...e,start,end,confirmed:el('waterBetaConfirmed').checked});if(!r)return;try{let list=H.mergeHistory(readHistory(),r);if(!writeHistory(list)){status('浏览器未允许保存，本次估算未记入历史。');return}renderHistory();status('这次估算已保存在本机，不重复计入同一潮。')}catch(e){status(e.message)}};
})();
