const assert=require('node:assert/strict'),H=require('../js/water-estimate.js'),M=require('../js/water-multi.js'),C=require('../js/water-day-crosscheck.js'),models=require('../js/water-day-crosscheck-model.js');
const s={start:Date.UTC(2026,0,1),inner:[],outer:[]};
for(let i=0;i<288;i++){let z=i<60?3.8:i<=96?3.8+(i-60)/36:i<=104?4.8-(i-96)*.07:4.24-Math.min(.4,(i-104)*.01);s.inner.push(z);s.outer.push(i<60?3.7:i<=96?z+.15:i<=104?4.95:Math.max(3.65,4.95-(i-104)*.018))}
const a=H.detect(s),b=M.classify(s),events=M.reconcileDay(s,a,b),original={series:s,events,meta:{days:1}},snapshot=JSON.stringify(original);
assert.equal(events[0].kind,'earlyClose');
const result=C.compare(original,H,M,models);
assert.equal(result.checks.length,events.length);
const q=result.checks[0];assert(q.a&&q.b);
assert.equal(q.a.end,events[0].end);
assert.equal(q.a.volume,H.estimate(s,events[0].start,events[0].end).volume);
assert(Math.abs(q.b.end-q.a.end)<=1,'preserve early fix');assert(Math.abs(q.b.start-q.a.start)<=1);
assert.equal(JSON.stringify(original),snapshot,'original result immutable');
const clipped={...original,series:{...s,edgeOverlapStart:events[0].end}};
assert.equal(C.compare(clipped,H,M,models).checks[0].status,'unavailable');
const partial={...original,events:[{kind:'partial',start:60,end:null}]};assert.equal(C.compare(partial,H,M,models).checks[0].status,'unavailable');
assert.equal(C.compare({...original,meta:{days:3}},H,M,models),null);
assert.equal(C.compare(original,H,M,null),null);
console.log('PASS patched A preserved; B independent residual model; early and edge guards, original unchanged');
