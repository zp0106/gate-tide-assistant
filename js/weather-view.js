// The home's summary is calculated only from a complete, contiguous local-hour window.
function homeForecastSummary(forecast,start){
 const h=forecast?.hourly, empty={rain:null,gust:null,gustTime:null,start:null,end:null};
 if(!Array.isArray(h?.time)||typeof start!=='string')return empty;
 const i=h.time.indexOf(start),parse=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:00$/.test(t)?Date.parse(t+'Z'):NaN;
 const first=parse(start);
 if(i<0||!Number.isFinite(first)||h.time.length<i+24)return empty;
 const times=h.time.slice(i,i+24);if(times.some((t,j)=>parse(t)!==first+j*3600000))return empty;
 const values=k=>{const a=h[k]?.slice(i,i+24);return a?.length===24&&a.every(x=>Number.isFinite(x)&&x>=0)?a:null};
 const rain=values('precipitation'),gust=values('wind_gusts_10m'),max=gust?Math.max(...gust):null;
 return {rain:rain?Number(rain.reduce((a,b)=>a+b,0).toFixed(2)):null,gust:max,gustTime:gust?times[gust.indexOf(max)]:null,start,end:times[23]};
}
// V3.2.0 vector artwork; existing weather-code classifications stay unchanged.
function weatherIcon(code){
 if(!Number.isFinite(code)){const empty=document.createElement('span');empty.textContent='—';return empty}
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 64 48');svg.setAttribute('class','weatherArt');svg.setAttribute('aria-hidden','true');
 function shape(tag,attrs){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e)}
 const cx=code===0?32:43,cy=code===0?24:15;
 if(code<=2){
  shape('circle',{cx,cy,r:code===0?11:9,fill:'var(--weather-sun)',stroke:'#d39637','stroke-width':1.2});
  for(let i=0;i<8;i++)shape('path',{d:'M'+cx+' '+(cy-(code===0?15:11))+'v-3',stroke:'#db9c38','stroke-width':2.1,'stroke-linecap':'round',transform:'rotate('+i*45+' '+cx+' '+cy+')'});
 }
 if(code!==0){
  shape('path',{d:'M14 33a8 8 0 0 1-1-16 12 12 0 0 1 22-3 7 7 0 0 1 11 5 7 7 0 1 1 1 14Z',fill:'var(--weather-cloud)',stroke:'var(--weather-cloud-edge)','stroke-width':1.2,'stroke-linejoin':'round'});
  shape('path',{d:'M15 20q2-9 10-10',stroke:'#fff','stroke-opacity':.67,'stroke-width':1.4,fill:'none','stroke-linecap':'round'});
 }
 if([45,48].includes(code)){for(const [y,x,w] of [[38,9,44],[43,16,31]])shape('path',{d:'M'+x+' '+y+'h'+w,stroke:'var(--weather-cloud-edge)','stroke-width':2,'stroke-linecap':'round'})}
 else if(code>=95){shape('path',{d:'M33 29l-9 12h8l-3 7 14-16h-9l3-3Z',fill:'#f5b63e',stroke:'#c88b20','stroke-width':.7})}
 else if(code>=71&&code<=77||code===85||code===86){for(const x of [18,32,46])shape('path',{d:'M'+(x-3)+' 41h6m-3-3v6m-2-5 4 4m0-4-4 4',stroke:'var(--weather-snow)','stroke-width':1.35,'stroke-linecap':'round'})}
 else if(code>=51){for(const x of [18,32,46])shape('path',{d:'M'+x+' 36l-4 8',stroke:'var(--weather-rain)','stroke-width':2.6,'stroke-linecap':'round'})}
 return svg
}
function createWeatherView({state,$,weather,val,wind,level,today,localHour,graph,tz,dayDetail}){
function renderHomeSummary(){
 const loc=state.loc;const data=homeForecastSummary(loc?state.forecast:null,localHour());
 $('homeLocation').textContent=loc?'查询地点：'+(loc.name||'当前位置'):'尚未选择地点';
 $('homeSummaryRain').textContent=data.rain===null?'暂无完整数据':data.rain.toFixed(1)+' mm';
 $('homeSummaryGust').textContent=data.gust===null?'暂无完整数据':data.gust.toFixed(1)+' km/h';
 $('homeSummaryGustTime').textContent=data.gustTime?data.gustTime.replace('T',' ')+'（北京时间）':'';
 $('homeSummaryWindow').textContent=data.start?'未来24小时 · 自 '+data.start.replace('T',' ')+' 整点起（预报）':'暂无完整的未来24小时预报';
}
function renderStatus(){
 renderHomeSummary();
const has=!!state.forecast, offline=!navigator.onLine, failed=!!state.loc&&state.forecastFailedLoc===state.loc, refreshing=!!state.loc&&state.forecastRefreshingLoc===state.loc;
let label=!state.loc?'尚未选择地点':offline?(has?'离线 · 显示上次预报':'离线 · 暂无预报'):refreshing?(has?'正在刷新 · 显示上次预报':'正在刷新 · 暂无预报'):failed?(has?'刷新失败 · 显示上次预报':'刷新失败 · 暂无预报'):has?(Date.now()-state.loaded>1800000?'预报获取已超过30分钟':'显示预报'):'暂无预报';
if(has)label+=' · 获取于 '+new Date(state.loaded).toLocaleString('zh-CN',{timeZone:tz})+'（北京时间） · 非现场实测';
$('homeTime').textContent=$('weatherFresh').textContent=label;
}
function firstForecastIndex(hourly){return hourly.time.findIndex(t=>t>=localHour())}
function table(id,heads,rows){let t=document.createElement('table');for(let [i,r] of [heads,...rows].entries()){let tr=t.insertRow();for(let x of r){let c=document.createElement(i?'td':'th');c.textContent=x;tr.append(c)}}$(id).replaceChildren(t)}

function showWeather(){ $('place').textContent=state.loc?state.loc.name:'尚未选择地点';if(!state.forecast){for(let id of ['weatherNow','hourly','daily'])$(id).replaceChildren();return}let c=state.forecast.current,h=state.forecast.hourly,d=state.forecast.daily; $('weatherNow').textContent=[weather(c.weather_code),val(c.temperature_2m,'°C'),wind(c.wind_direction_10m,c.wind_speed_10m),level(c.wind_speed_10m),val(c.wind_speed_10m,' km/h'),'阵风 '+val(c.wind_gusts_10m,' km/h')].join(' · ');let day=$('pick').value||today();let rows=h.time.map((t,i)=>t.startsWith(day)?[t.slice(11),weather(h.weather_code[i]),val(h.temperature_2m[i],'°C'),val(h.precipitation_probability[i],'%'),wind(h.wind_direction_10m[i],h.wind_speed_10m[i]),level(h.wind_speed_10m[i]),val(h.wind_gusts_10m[i],' km/h')]:null).filter(Boolean);table('hourly',['时间','天气','温度','降水概率','风向','风力','阵风'],rows.length?rows:[['该日无预报']]);table('daily',['日期','天气','温度','降水概率','主风向','最大风力'],d.time.map((t,i)=>[t.slice(5),weather(d.weather_code[i]),val(d.temperature_2m_min[i])+'~'+val(d.temperature_2m_max[i],'°C'),val(d.precipitation_probability_max[i],'%'),wind(d.wind_direction_10m_dominant[i],d.wind_speed_10m_max[i]),level(d.wind_speed_10m_max[i])]));}

const oldShow=showWeather;showWeather=function(){oldShow();let a=$('alert'),svg=$('tempchart');a.textContent='';svg.replaceChildren();if(!state.forecast)return;let c=state.forecast.current,d=state.forecast.daily;let warnings=[];if(c.wind_gusts_10m>=50||c.wind_speed_10m>=39)warnings.push('注意大风');if([65,82,95,96,99].includes(c.weather_code))warnings.push('注意强降雨或雷雨');a.textContent=warnings.join(' · ');let values=d.temperature_2m_max;if(!values||values.some(v=>!Number.isFinite(v)))return;let lo=Math.min(...values)-2,hi=Math.max(...values)+2,pts=values.map((v,i)=>[20+i*280/Math.max(1,values.length-1),78-(v-lo)/(hi-lo)*55]);let ns='http://www.w3.org/2000/svg',line=document.createElementNS(ns,'polyline');line.setAttribute('points',pts.map(p=>p.join(',')).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','#329bc9');line.setAttribute('stroke-width','3');svg.append(line);pts.forEach((p,i)=>{let t=document.createElementNS(ns,'text');t.setAttribute('x',p[0]);t.setAttribute('y',p[1]-7);t.setAttribute('text-anchor','middle');t.setAttribute('fill','currentColor');t.setAttribute('font-size','11');t.textContent=values[i]+'°';svg.append(t)})};


const show22=showWeather;showWeather=function(){show22();$('homeWeather').textContent=$('weatherNow').textContent||'等待天气数据';$('metrics').replaceChildren();$('needle').setAttribute('visibility','hidden');$('windLabel').textContent='';for(let id of ['windGraph','rainGraph','probGraph','pressureGraph'])$(id).replaceChildren();if(!state.forecast)return;let c=state.forecast.current,h=state.forecast.hourly,d=state.forecast.daily;let day=d.time.indexOf(today());for(let [k,v] of [['体感温度',val(c.apparent_temperature,'°C')],['湿度',val(c.relative_humidity_2m,'%')],['气压',val(c.surface_pressure,' hPa')],['日出',d.sunrise?.[day]?.slice(11)||'—'],['日落',d.sunset?.[day]?.slice(11)||'—']]){let b=document.createElement('div');b.className='metric';b.textContent=k;let t=document.createElement('strong');t.textContent=v;b.append(t);$('metrics').append(b)}if(Number.isFinite(c.wind_direction_10m)&&c.wind_speed_10m>=1){$('needle').setAttribute('visibility','visible');$('needle').setAttribute('transform','rotate('+c.wind_direction_10m+' 70 70)')}$('windLabel').textContent='箭头指向风的来向 · '+wind(c.wind_direction_10m,c.wind_speed_10m);let i=firstForecastIndex(h);if(i<0)return;let times=h.time.slice(i,i+48),v=k=>(h[k]||[]).slice(i,i+48);graph('windGraph',[{v:v('wind_speed_10m'),color:'#329bc9'},{v:v('wind_gusts_10m'),color:'#e58a39'}],times);graph('rainGraph',[{v:v('precipitation'),color:'#329bc9'}],times);graph('probGraph',[{v:v('precipitation_probability'),color:'#329bc9'}],times);graph('pressureGraph',[{v:v('surface_pressure'),color:'#329bc9'}],times);if(v('wind_gusts_10m').some(x=>x>=50)||v('weather_code').some(x=>[65,82,95,96,99].includes(x)))$('alert').textContent+=' · 未来48小时注意大风或强降雨雷雨（预报提示）'};

const baseShow=showWeather;showWeather=function(){baseShow();let el=$('riskTimeline');el.replaceChildren();$('riskNote').textContent='暂无预报';if(!state.forecast)return;let h=state.forecast.hourly,i=firstForecastIndex(h);if(i<0)return;let times=h.time.slice(i,i+48);$('riskNote').textContent='预报提示 · '+times[0].replace('T',' ')+' 起';let labels=document.createElement('div');labels.className='risklabels';for(let t of [0,12,24,36,48]){let x=document.createElement('span');x.textContent='+'+t+'h';labels.append(x)}el.append(labels);for(let [name,test] of [['降雨',j=>h.precipitation?.[j]>=.1],['大风',j=>h.wind_speed_10m[j]>=39||h.wind_gusts_10m[j]>=50],['雷雨',j=>[95,96,99].includes(h.weather_code[j])]]){let row=document.createElement('div'),bar=document.createElement('div'),label=document.createElement('span');row.className='riskrow';bar.className='riskbar';label.textContent=name;for(let k=0;k<48;k++){let cell=document.createElement('i');if(k>=times.length||!Number.isFinite(h.weather_code?.[i+k])||!Number.isFinite(h.precipitation?.[i+k])||!Number.isFinite(h.wind_speed_10m?.[i+k])||!Number.isFinite(h.wind_gusts_10m?.[i+k]))cell.className='unknown';else if(test(i+k))cell.className='active';cell.title=times[k]||'无数据';bar.append(cell)}row.append(label,bar);el.append(row)}};

let chartMetric='wind';for(let [key,label] of [['wind','风力'],['rain','降雨'],['prob','概率'],['temp','温度'],['pressure','气压']]){let b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',String(key===chartMetric));b.onclick=()=>{chartMetric=key;document.querySelectorAll('[data-chart]').forEach(e=>e.hidden=e.dataset.chart!==key);Array.from($('chartTabs').children).forEach(e=>e.setAttribute('aria-pressed',String(e===b)));$('chartReadout').textContent=state.forecast?.hourly&&firstForecastIndex(state.forecast.hourly)>=0?'触摸图表查看数值':'暂无未来预报'};$('chartTabs').append(b)}
const show25=showWeather;showWeather=function(){show25();dayDetail($('pick').value||today());$('hourTemp').replaceChildren();$('chartReadout').textContent='暂无未来预报';if(!state.forecast)return;let h=state.forecast.hourly,d=state.forecast.daily,i=firstForecastIndex(h);if(i>=0){let times=h.time.slice(i,i+48);graph('hourTemp',[{v:h.temperature_2m.slice(i,i+48),color:'#329bc9'}],times)}$('daily').replaceChildren();d.time.forEach((t,j)=>{if(t<today())return;let b=document.createElement('div');b.className='dailyCard';let a=document.createElement('div'),w=document.createElement('strong'),v=document.createElement('div'),f=document.createElement('div');a.textContent=t.slice(5);w.textContent=weather(d.weather_code[j]);v.textContent=val(d.temperature_2m_min[j])+'~'+val(d.temperature_2m_max[j],'°C');f.textContent='降水 '+val(d.precipitation_probability_max[j],'%')+' · '+level(d.wind_speed_10m_max[j]);b.append(a,weatherIcon(d.weather_code[j]),w,v,f);$('daily').append(b)});$('chartReadout').textContent=i<0?'暂无未来预报':'触摸图表查看数值'};
for(let [id,keys,unit] of [['windGraph',['wind_speed_10m','wind_gusts_10m'],' km/h'],['rainGraph',['precipitation'],' mm'],['probGraph',['precipitation_probability'],'%'],['hourTemp',['temperature_2m'],'°C'],['pressureGraph',['surface_pressure'],' hPa']]){$(id).addEventListener('pointerdown',e=>{if(!state.forecast)return;let h=state.forecast.hourly,i=firstForecastIndex(h);if(i<0)return;let r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*320,j=i+Math.max(0,Math.min(47,Math.round((x-35)/275*47)));if(!h.time[j])return;$('chartReadout').textContent=h.time[j].replace('T',' ')+' · '+keys.map(k=>val(h[k]?.[j],unit)).join(' / ')})}

const renderBase=showWeather;
function renderProfessional(){
 const root=$('professionalData');root.replaceChildren();
 const f=state.forecast,h=f?.hourly,d=f?.daily;
 function group(name,rows){const box=document.createElement('div'),head=document.createElement('h3'),grid=document.createElement('div');box.className='weatherGroup';grid.className='dataGrid';head.textContent=name;box.append(head,grid);for(const [k,v] of rows){const row=document.createElement('p');row.textContent=k+'：'+v;grid.append(row)}root.append(box);return box}
 if(!h?.time||!d?.time){group('专业气象数据',[['状态','暂无预报']]);return}
 const i=firstForecastIndex(h),fmt=(v,u)=>Number.isFinite(v)?v.toFixed(1)+u:'暂无数据';
 function windowValues(k,n){const a=i<0?[]:h[k]?.slice(i,i+n)||[];return a.length===n&&a.every(Number.isFinite)?a:null}
 group('累计预报降水量',[6,12,24,48].map(n=>{const a=windowValues('precipitation',n);return ['未来'+n+'小时',a?fmt(a.reduce((x,y)=>x+y,0),' mm'):'暂无完整数据']}));
 const rainBox=group('未来七天预报降水',[]);const maxRain=Math.max(1,...(d.precipitation_sum||[]).filter(Number.isFinite));for(const [j,t] of d.time.entries()){if(t<today())continue;const v=d.precipitation_sum?.[j];if(!Number.isFinite(v)){const missing=document.createElement('p');missing.textContent=t.slice(5)+' · 暂无数据';rainBox.append(missing);continue}const row=document.createElement('div'),bar=document.createElement('progress');row.className='rainRow';row.textContent=t.slice(5)+' · '+fmt(v,' mm')+' ';bar.max=maxRain;bar.value=v;bar.setAttribute('aria-label',t+'预报降水 '+v+'毫米');row.append(bar);rainBox.append(row)}
 const windBox=group('48小时风况',[['最大预报风速','wind_speed_10m'],['最大预报阵风','wind_gusts_10m']].map(([label,k])=>{const a=windowValues(k,48);if(!a)return [label,'暂无完整数据'];const m=Math.max(...a);return [label,fmt(m,' km/h')+' · '+h.time[i+a.indexOf(m)].replace('T',' ')]}));
 const windTable=document.createElement('table');for(const row of [['时间','风速 km/h','阵风 km/h','风向'],...Array.from({length:i<0?0:Math.min(48,h.time.length-i)},(_,k)=>{const j=i+k;return [h.time[j].replace('T',' '),fmt(h.wind_speed_10m?.[j],''),fmt(h.wind_gusts_10m?.[j],''),Number.isFinite(h.wind_direction_10m?.[j])?wind(h.wind_direction_10m[j],h.wind_speed_10m?.[j]):'暂无数据']})]){const tr=windTable.insertRow();for(const v of row){const td=tr.insertCell();td.textContent=v}}const scroll=document.createElement('div');scroll.className='scroll';scroll.append(windTable);windBox.append(scroll);
 group('环境指标',[['能见度','visibility',' m'],['露点','dew_point_2m',' °C'],['云量','cloud_cover','%'],['地表土壤温度','soil_temperature_0cm',' °C'],['体感温度','apparent_temperature',' °C'],['降雪量','snowfall',' cm']].map(([label,k,u])=>[label,fmt(h[k]?.[i],u)]));
 const j=d.time.indexOf(today());group('每日环境预报',[['日照时长',fmt(Number.isFinite(d.sunshine_duration?.[j])?d.sunshine_duration[j]/3600:null,' h')],['紫外线指数',fmt(d.uv_index_max?.[j],'')],['累计降雪',fmt(d.snowfall_sum?.[j],' cm')]]);
}
return {renderStatus,render(){renderStatus();renderBase();renderProfessional();for(const id of ['homeWeather','weatherNow']){const el=$(id),parts=el.textContent.split(' · ');if(parts.length>1){el.replaceChildren();for(const part of parts){const span=document.createElement('span');span.className='weatherValue';span.textContent=part;el.append(span)}}}}};}
