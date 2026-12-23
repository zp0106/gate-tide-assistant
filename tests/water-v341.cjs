const assert=require('node:assert/strict'),M=require('../js/water-multi.js'),MI=require('../js/water-multi-image.js');
const time={start:0,count:864,points:[{t:0,x:141.42},{t:268*300000,x:396.67},{t:536*300000,x:655.46},{t:804*300000,x:912.55}]};
let corrected=MI.repairHorizontal({x0:127,x1:967,width:1170},time);assert.equal(corrected.x0,138);assert.equal(corrected.x1,967);
assert.equal(MI.repairHorizontal({x0:127,x1:967,width:1170},{...time,count:288}).x0,127);
assert.equal(MI.repairHorizontal({x0:139,x1:967,width:1170},time).x0,139);
const w=100,h=100,green=new Uint8Array(w*h);
for(let y=5;y<90;y++)for(let x=20;x<23;x++)green[y*w+x]=1; // steep thin line
for(let y=20;y<80;y++)for(let x=0;x<w;x++)if((x-70)**2+(y-50)**2<=10**2)green[y*w+x]=1;
const markers=MI.markerColumns(green,w,h,945);
assert(!markers[21]);assert(markers[70]);
const s={start:0,inner:Array(864).fill(3.8),outer:Array(864).fill(3.3)};
for(let i=700;i<864;i++){let d=i-700;s.outer[i]=Math.min(4.98,3.6+d*.035);s.inner[i]=d<9?3.8:d<75?3.8+Math.min(1.03,(d-9)*.022):4.83-Math.min(.48,(d-75)*.055);}
let events=M.classify(s),e=events.find(e=>e.kind==='earlyClose');assert(e,'early recession should be detected even while outer stays high');assert(Number.isInteger(e.end));assert(e.end>=772&&e.end<=778);assert(e.review);assert(!('volume' in e));assert(!M.sensitivity(s,e),'early closure is not eligible for automatic trial range');
assert(!M.sensitivity(s,{kind:'partial',start:710,end:null}));
let regular={kind:'candidate',start:710,end:775};let r=M.sensitivity(s,regular);assert(r&&r.low<=r.high&&r.low>0);assert(!('volume' in r));
let ordinary=structuredClone(s);for(let i=775;i<864;i++){ordinary.inner[i]=4.83-Math.min(.48,(i-775)*.055);ordinary.outer[i]=4.98-Math.min(.65,(i-775)*.06);}
assert(!M.classify(ordinary).some(x=>x.kind==='earlyClose'),'ordinary falling outer and inner not early closure');
console.log('PASS V3.4.1 origin/marker safeguards, early recession and conditional sensitivity');
const oldS=structuredClone(s);const before=JSON.stringify(oldS);const candidate={kind:'candidate',start:710,end:775};
const check=M.stability(oldS,candidate);assert(check&&typeof check.consistent==='boolean');assert.equal(JSON.stringify(oldS),before);assert.equal(M.stability(oldS,{kind:'partial',start:710,end:null}),null);
console.log('PASS candidate perturbation check does not mutate source or claim actual accuracy');
const WI=require('../js/water-image.js');
let ticks=[{t:'4.5',y:140},{t:'4',y:180},{t:'3.57',y:220},{t:'3',y:260},{t:'25',y:300},{t:'4',y:340}];
const refAxis={width:945,spacing:40,origin:100,axisTop:5,axisDy:.5};
assert.deepEqual(WI.referenceVertical(ticks,{width:945,spacing:40,origin:100},refAxis),null,'ties are insufficient evidence');
ticks[2].t='3.5';
assert.deepEqual(WI.referenceVertical(ticks,{width:945,spacing:40,origin:100},refAxis),{dy:.5,top:5,count:4,dayVerified:true});
assert.equal(WI.referenceVertical(ticks,{width:945,spacing:48,origin:100},refAxis),null,'different grid must not be assumed identical');
console.log('PASS independently corroborated vertical scale fallback');
// Retain image measurement precision until the final trial result; a
// separately rounded pair of levels can exaggerate a very small rise.
const fractional={start:0,inner:Array(864).fill(4.474),outer:Array(864).fill(4.7)};
for(let i=103;i<=130;i++)fractional.inner[i]=4.584;
const fullPrecision=M.preciseVolume(fractional,102,130);
const expected=7.91*(4.584-4.474)**.492*4.584**1.7*(28/12)*.36;
assert(Math.abs(fullPrecision.volume-expected)<1e-8);
assert.equal(M.preview({...fractional,estimateInner:fractional.inner.slice()},102,130).volume,fullPrecision.volume);
assert.notEqual(M.preview(fractional,102,130).volume,fullPrecision.volume,'original curve retains original numerical path');
console.log('PASS three-day trial preserves measured subpixel water levels');
// A green stroke hides the upper red edge. Restore the red centre from
// visible colour and independently observed red stroke width, not a new peak.
const chartW=945,chartH=300,rgba=new Uint8ClampedArray(chartW*chartH*4).fill(255);
function ink(x,y,c){const i=(y*chartW+x)*4;rgba.set(c,i)}
for(let x=100;x<=780;x++)for(let y=99;y<=101;y++)ink(x,y,[220,22,61,255]);
for(let x=300;x<=310;x++)for(let y=97;y<=100;y++)ink(x,y,[42,197,47,255]);
const geometry={x0:100,x1:780,origin:30,spacing:40,yEnd:270,width:945};
const axis={top:5,dy:.5},point=y=>axis.top-(y-geometry.origin)*axis.dy/geometry.spacing;
const synthetic=Array.from({length:864},(_,i)=>{const x=100+i*680/863;return point(x>=300&&x<=310?101:100)});
const correctedRed=MI.refineOcclusion({width:chartW,height:chartH,data:rgba},geometry,axis,synthetic,[[35,233,194],[213,58,208]]);
assert.equal(correctedRed[50],synthetic[50],'isolated red stroke remains unchanged');
assert(Math.abs(correctedRed[260]-point(100))<Math.abs(synthetic[260]-point(100)),'visible edge reduces occlusion bias');
console.log('PASS occluded red edge uses local pixel evidence without moving unrelated levels');
