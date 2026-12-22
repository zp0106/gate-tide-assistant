const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('js/weather-view.js','utf8');const sandbox=vm.createContext({});vm.runInContext(source,sandbox);
const day='2026-12-22',start=day+'T18:00',times=Array.from({length:25},(_,i)=>new Date(Date.UTC(2026,11,22,18+i)).toISOString().slice(0,16));
let h={time:times.slice(),precipitation:Array(25).fill(.2),wind_gusts_10m:Array.from({length:25},(_,i)=>i+5)};
function summary(hourly,now=start){return JSON.parse(vm.runInContext('JSON.stringify(homeForecastSummary('+JSON.stringify({hourly})+','+JSON.stringify(now)+'))',sandbox))}
let s=summary(h);assert.equal(s.rain,4.8);assert.equal(s.gust,28);assert.equal(s.gustTime,times[23]);assert.equal(s.start,start);
let missing={...h,precipitation:h.precipitation.slice()};missing.precipitation[4]=null;s=summary(missing);assert.equal(s.rain,null);assert.equal(s.gust,28);
let gap={...h,time:h.time.slice()};gap.time[4]=gap.time[5];s=summary(gap);assert.equal(s.rain,null);assert.equal(s.gust,null);
s=summary(h,'2026-12-25T00:00');assert.equal(s.rain,null);assert.equal(s.gust,null);
s=summary({...h,time:times.slice(0,23)});assert.equal(s.rain,null);assert.equal(s.gust,null);
const E=class{constructor(){this.s='';this.children=[];this.dataset={};this.value=''}set textContent(v){this.s=String(v);this.children=[]}get textContent(){return this.s+this.children.map(e=>e.textContent).join('')}append(...e){this.children.push(...e)}replaceChildren(...e){this.children=e;this.s=''}setAttribute(k,v){this[k]=v}addEventListener(){}insertRow(){let e=new E;this.append(e);return e}insertCell(){return this.insertRow()}};
let elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,new E);return elements.get(id)},document={createElement:()=>new E,createElementNS:()=>new E,querySelectorAll:()=>[]},state={loc:{name:'甲'},forecast:null,loaded:0},navigator={onLine:true};
const view=new Function('document','navigator','state','$','day','start',source+';return createWeatherView({state,$,weather:()=>"",val:x=>String(x),wind:()=>"",level:()=>"",today:()=>day,localHour:()=>start,graph(){},tz:"Asia/Shanghai",dayDetail(){}})')(document,navigator,state,$,day,start);
// Previous bug: tab handler throws ReferenceError i even before forecast is loaded.
$('chartTabs').children[1].onclick();assert.equal($('chartReadout').textContent,'暂无未来预报');view.renderStatus();assert.equal($('homeLocation').textContent,'查询地点：甲');
state.forecast={hourly:h};state.loaded=Date.now();view.renderStatus();assert.match($('homeSummaryRain').textContent,/4.8 mm/);assert.match($('homeSummaryGust').textContent,/28.0 km\/h/);$('chartTabs').children[2].onclick();assert.match($('chartReadout').textContent,/触摸图表/);
state.loc={name:'乙'};state.forecast=null;state.loaded=0;view.renderStatus();assert.equal($('homeLocation').textContent,'查询地点：乙');assert.match($('homeSummaryRain').textContent,/暂无/);
navigator.onLine=false;view.renderStatus();assert.match($('homeTime').textContent,/离线/);
console.log('PASS V3.1 home summary continuity, missing data, location/status, and chart switching');
