// Original source image is supplied locally; never commit private chart or ledger.
const assert=require('node:assert/strict'),H=require('../js/water-estimate.js'),M=require('../js/water-multi.js'),A=require('../js/water-image.js');
const s={start:Date.UTC(2026,0,1),inner:[],outer:[]};
for(let i=0;i<288;i++){let z=i<60?3.8:i<=96?3.8+(i-60)/36:i<=104?4.8-(i-96)*.07:4.24-Math.min(.4,(i-104)*.01);s.inner.push(z);s.outer.push(i<60?3.7:i<=96?z+.15:i<=104?4.95:Math.max(3.65,4.95-(i-104)*.018))}
const primary=H.detect(s), classified=M.classify(s);
assert.equal(primary.length,1);assert.equal(classified.filter(e=>e.kind==='earlyClose').length,1);
assert(classified[0].end<primary[0].end-12);
const got=M.reconcileDay(s,primary,classified);
assert.equal(got[0].kind,'earlyClose');assert.equal(got[0].start,primary[0].start,'preserve day opening');
assert.equal(got[0].end,classified[0].end,'strong early-close evidence must override later crossing');
assert.equal(got.filter(e=>Number.isInteger(e.start)&&Number.isInteger(e.end)).length,1,'no duplicate event');
const normal={...s,inner:s.inner.map((_,i)=>3.8+Math.min(40,Math.max(0,i-60))*.015),outer:s.outer.map((_,i)=>i>=60&&i<140?4.9:3.7)};
const n=H.detect(normal);assert.deepEqual(M.reconcileDay(normal,n,M.classify(normal)).filter(e=>e.kind==='引水估算'),n);
// An overlap at the far right may obscure red, but nothing permits inventing a late close.
const img={width:600,height:250,data:new Uint8ClampedArray(600*250*4).fill(255)},grid={x0:10,x1:584,origin:10,spacing:30,yEnd:190},axis={top:5,dy:.5};
function set(x,y,color){img.data.set([...color,255],(y*img.width+x)*4)}
for(let i=0;i<288;i++){const x=10+i*2;set(x,80,[220,20,50]);set(x,77,[30,205,40]);if(i>=285)set(x,80,[30,205,40])}
const t=A.trace(img,grid,axis);assert.equal(t.edgeOverlapStart,285);assert.equal(t.gaps[0],3);
assert(t.inner.slice(285).every((v,i)=>Math.abs(v-t.outer[285+i])<1e-9));
const clipped={...s,edgeOverlapStart:285};
const fake={kind:'引水估算',start:240,end:286,review:true};
assert(M.reconcileDay(clipped,[fake],[]).every(e=>e.kind!=='引水估算'&&e.kind!=='earlyClose'),'inferred endpoint must not certify gate close');
console.log('PASS early-recession precedence, unchanged normal day, bounded terminal overlap');
