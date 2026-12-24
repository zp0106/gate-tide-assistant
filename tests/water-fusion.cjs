const assert=require('node:assert/strict'),T=require('../js/water-tide-reference.js'),F=require('../js/water-fusion.js');
const start=Date.parse('2026-12-23T00:00:00+08:00');
const inner=Array.from({length:288},(_,i)=>4+Math.max(0,Math.min(i-34,36))*.012);
const outer=inner.map((v,i)=>v+.05+Math.max(0,Math.min(i-30,30))*.007);
const series={start,inner,outer};
const est=(i,j)=>({volume:(j-i)*2,hours:(j-i)/12});
const a={start:34,end:70,volume:72,kind:'引水估算'},b={start:35,end:69,volume:68};
let q=F.choose(series,a,b,est,T);
assert.equal(q.start,35);assert.equal(q.end,70);assert.equal(q.volume,70);
assert.equal(F.choose(series,a,{...b,start:33},est,T),null);
assert.equal(F.choose({...series,outer:inner.map(x=>x-.1)},a,b,est,T),null);
assert.equal(F.choose(series,{...a,start:0},b,est,T),null);
assert.equal(F.choose(series,a,{...b,start:35,volume:20},est,T),null);
assert.equal(F.choose({...series,start:start+6*3600000},a,b,est,T),null);
assert.equal(F.choose({...series,start:start-30*60000},a,b,est,T),null);
assert.equal(F.choose({...series,edgeOverlapStart:70},a,b,est,T),null);
assert.equal(F.choose(series,{...a,kind:'partial'},b,est,T),null);
const saved=JSON.stringify({series,a,b});F.choose(series,a,b,est,T);assert.equal(JSON.stringify({series,a,b}),saved);
console.log('PASS bounded three-source choice, curve validation and preserve incomplete/abnormal inputs');
// Volume-only B participates without inventing a B opening timestamp.
const multiSeries={...series,inner:[...inner,...inner,...inner],outer:[...outer,...outer,...outer]};
const multiCandidate={...a,kind:'candidate',source:'three-only'};
assert.deepEqual(F.choose(multiSeries,multiCandidate,{volume:68},est,T),{start:36,end:70,volume:68,hours:34/12});
assert.equal(F.choose(multiSeries,{...multiCandidate,source:'pair-conflict'},{volume:68},est,T),null);
assert.equal(F.choose(multiSeries,multiCandidate,{volume:72},est,T),null);
// Missing, severe conflict, and unsupported weak curves never "repair" a tide.
assert.equal(F.choose(series,a,{start:35,volume:NaN},est,T),null);
assert.equal(F.choose({...series,inner:Array(288).fill(4)},a,b,est,T),null);
