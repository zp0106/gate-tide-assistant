const assert=require('node:assert/strict');
for(const n of ['start','close','short','longStart','long','presence'])require('../js/water-model-'+n+'.js');
const R=require('../js/water-research.js'),M=require('../js/water-multi.js'),P=require('../js/water-pair.js'),H=require('../js/water-estimate.js');
const y=Array.from({length:864},(_,i)=>3.75+.95*Math.sin((i-24)*2*Math.PI/144)),x=[3.66];let on=false,last=-100;
for(let i=0;i<863;i++){let head=y[i]-x[i],rising=y[Math.min(i+4,863)]>y[i];if(!on&&i-last>65&&rising&&head>.08)on=true;if(on&&!rising&&head<.02){on=false;last=i}x.push(x[i]-.001+(on?.15*head:0))}
const multi={meta:{days:3},series:{start:0,inner:x,outer:y}},day={meta:{days:1},series:{start:576*300000,inner:x.slice(576),outer:y.slice(576)}};
multi.events=M.classify(multi.series);day.events=H.detect(day.series);const frozen=JSON.stringify({day,multi}),orig=P.combine(day,multi);
const pair=R.combine(day,multi,P);
assert.equal(JSON.stringify({day,multi}),frozen,'research must not mutate source data or standalone estimator');
for(const e of orig.events.filter(e=>e.kind==='pairedDay'&&e.source==='day-overlap'))assert(pair.events.some(q=>q.kind==='pairedDay'&&q.start===e.start&&q.end===e.end&&q.volume===e.volume),'one-day result must remain intact');
for(const e of pair.events){if(e.kind==='pairedDay'&&e.researchVolume!==undefined)assert(Number.isFinite(e.researchVolume)&&e.researchVolume>0);if(e.kind==='earlyClose'||e.kind==='partial')assert.equal(e.researchVolume,undefined)}
assert(!R.combine(day,{...multi,meta:{...multi.meta,relaxedTrace:true}},P).meta.research,'relaxed trace must retain conservative behavior');
assert(R.pattern(x,y).length===100);console.log('PASS local synthetic model inference, preserved day values, immutable input and soft fallback');
