const assert=require('node:assert/strict'),A=require('../js/water-image.js'),H=require('../js/water-estimate.js'),M=require('../js/water-multi.js');
const now=Date.parse('2026-12-23T11:46:00+08:00'),three=[{t:'12-20 11:51:00',x:112},{t:'12-21 10:11:00',x:320},{t:'12-22 08:31:00',x:528},{t:'12-23 06:51:00',x:736}];
assert.equal(A.timeAxis(three,112,781,now,true).count,864);
assert.throws(()=>A.timeAxis([{t:'12-16 11:51:00',x:112},{t:'12-18 16:01:00',x:320},{t:'12-20 20:11:00',x:528},{t:'12-23 00:21:00',x:736}],112,781,now,true),/一天|三天/);
const g={origin:100,spacing:40};assert.deepEqual(A.consensusVertical([{t:'4.5',y:140},{t:'4',y:180},{t:'3.51',y:220},{t:'3',y:260},{t:'2.5',y:300},{t:'2',y:340}],g),{dy:.5,top:5,count:6});
const s={start:Date.parse('2026-12-20T11:51:00+08:00'),inner:[],outer:[]};
for(let i=0;i<864;i++){const phase=i%144,tide=Math.floor(i/144),peak=3.7+1.0*Math.sin((phase-20)*2*Math.PI/144);s.outer.push(peak);let active=tide%2===0,z=3.7+(active?Math.max(0,Math.min(phase-25,25))*.02-Math.max(0,phase-60)*.5/84:0);s.inner.push(z)}
const events=M.classify(s);assert.equal(events.filter(e=>e.kind==='noResponse').length,3);assert.equal(events.filter(e=>e.kind==='candidate').length,3);assert(events.every(e=>e.volume===undefined),'three-day may not automatically publish point volume');
const day={start:s.start,inner:[],outer:[]};for(let i=0;i<288;i++){day.inner.push(4+Math.max(0,Math.min(i,22))*.015+Math.max(0,i-252)*.015);day.outer.push(i<50?4.8:i>=246?5:3.8)}
let edge=M.edges(day);assert.equal(edge.length,2);assert.equal(edge[0].start,null);assert.equal(edge[1].end,null);assert(edge.every(e=>!('volume'in e)));
const rec={kind:'引水估算',start:s.start+20*H.STEP,end:s.start+70*H.STEP,volume:50,confirmed:true,source:'day'};assert.equal(M.matchHistory({start:20,end:70},s,[rec]).volume,50);assert.equal(M.matchHistory({start:20,end:70},s,[{...rec,confirmed:false}]),null);
assert.equal(M.preview(s,0,80),null,'no calculation for an edge boundary');
console.log('PASS V3.4 independent range identification, three-day candidates, negative tide, edge dates and reviewed day-history matching');
const MI=require('../js/water-multi-image.js');
const words=(date,y,values)=>[date,...values].map((t,i)=>({t:String(t),x:50+i*72,y}));
let table=[...words('2026-12-19',100,['13:51:00','5.58','07:46:00','2.70','12:56:00','4.17','06:46:00','3.69']),...words('2026-12-20',140,['14:06:00','4.20','09:36:00','2.82','14:16:00','4.11','12:16:00','3.80'])];
assert.equal(MI.tableRows(table,945).length,2);assert.equal(MI.tableRows(table.slice(0,9),945).length,0);assert.equal(MI.tableRows(table.map((x,i)=>i===11?{...x,t:'99'}:x),945).length,0);
const img={width:15,height:15,data:new Uint8ClampedArray(15*15*4).fill(255)},grid={x0:2,x1:12,origin:2,spacing:2,yEnd:14},axis2={top:5,dy:.5},series={start:Date.parse('2026-12-20T12:11:00+08:00'),inner:[4,3.87,4],outer:[4,4,4]};
const row={date:'2026-12-20',values:[{stamp:series.start-300000,value:4.2},{stamp:series.start-300000,value:2.8},{stamp:series.start-300000,value:4.1},{stamp:series.start+300000,value:3.8}]};
let anchor=MI.checkTable(img,grid,axis2,series,[row]);assert.equal(anchor[0].status,'待复核');assert.equal(series.inner[1],3.87,'must not force conflict if unoccluded');
let xx=7,yy=Math.round(grid.origin+(axis2.top-3.8)*grid.spacing/axis2.dy);for(let y=yy-1;y<=yy+1;y++)for(let x=xx-1;x<=xx+1;x++){img.data.set([42,197,47,255],(y*img.width+x)*4)}
anchor=MI.checkTable(img,grid,axis2,series,[row]);assert.equal(anchor[0].status,'遮挡点按表格恢复');assert.equal(series.inner[1],3.8);assert.equal(series.inner[0],4);assert.equal(series.inner[2],4);
console.log('PASS historical table structure and isolated evidence-backed occlusion recovery');
