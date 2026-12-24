/* V3.5.1: user-provided 九曲河枢纽公众号农历经验潮时表.
 * Table has no column heading: these are uncalibrated reference tide times,
 * not observed opening/closing times, water levels or a dispatch schedule.
 * Pure module, read-only: never alters candidates, formula, or records. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WaterTideReference=api})(globalThis,function(){
'use strict';
const STEP=300000,DAY=86400000,OFFSET=28800000;
const refTable=Object.freeze([
 ['03:22','15:46'],['04:10','16:34'],['04:58','17:22'],['05:46','18:10'],['06:34','18:58'],
 ['07:22','19:46'],['08:10','20:34'],['08:58','21:22'],['09:46','22:10'],['10:34','22:58'],
 ['11:22','23:46'],['12:10','00:34'],['12:58','01:22'],['13:46','02:10'],['14:34','02:58']
].map(Object.freeze));
const names=['','初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
let fmt;try{fmt=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric'})}catch{}
function dateOf(stamp){if(!Number.isFinite(stamp))return null;try{return new Date(stamp+OFFSET).toISOString().slice(0,10)}catch{return null}}
function daily(date){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!fmt)return null;
 const noon=Date.parse(date+'T12:00:00+08:00');if(!Number.isFinite(noon)||dateOf(noon)!==date)return null;
 let parts;try{parts=fmt.formatToParts(new Date(noon))}catch{return null}
 const d=Number(parts.find(x=>x.type==='day')?.value),month=parts.find(x=>x.type==='month')?.value||'';
 if(!Number.isInteger(d)||d<1||d>30)return null;
 return refTable[(d-1)%15].map(time=>({date,time,lunar:'农历'+month+names[d],stamp:Date.parse(date+'T'+time+':00+08:00')})).sort((a,b)=>a.stamp-b.stamp);
}
function nearest(stamp){
 if(!Number.isFinite(stamp))return null;const d=dateOf(stamp);if(!d)return null;
 const midnight=Date.parse(d+'T00:00:00+08:00'),candidates=[];
 for(const offset of [0,-1,1]){const arr=daily(dateOf(midnight+offset*DAY));if(arr)candidates.push(...arr)}
 if(!candidates.length)return null;
 const ref=candidates.reduce((a,b)=>Math.abs(b.stamp-stamp)<Math.abs(a.stamp-stamp)?b:a);
 return {ref,minutes:Math.round((stamp-ref.stamp)/60000)};
}
function compare(series,event,b){
 if(!series||!Number.isFinite(series.start)||!event||!['引水估算','earlyClose','candidate','pairedDay','partial'].includes(event.kind))return null;
 const n=series.inner?.length||0,valid=i=>Number.isInteger(i)&&i>=0&&i<n;
 if(!valid(event.start)||event.start===0)return null;const a=nearest(series.start+event.start*STEP);if(!a)return null;
 const B=valid(b?.start)&&b.start>0?nearest(series.start+b.start*STEP):null;
 // Different reference cycles are shown explicitly; no automatic A/B voting.
 return {a,b:B,sameCycle:B?B.ref.stamp===a.ref.stamp:null};
}
return Object.freeze({daily,nearest,compare});
});
