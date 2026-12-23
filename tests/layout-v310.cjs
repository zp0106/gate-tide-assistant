const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let persisted={'tide-home-layout':JSON.stringify(['weather','tide','ferry','water'])};
function create(){
 class E{constructor(){this.children=[];this.dataset={};this.attributes={};this.textContent=''}append(e){this.children.push(e);e.parentNode=this}replaceChildren(){this.children=[]}setAttribute(k,v){this.attributes[k]=v}get nextSibling(){return this.parentNode?.children[this.parentNode.children.indexOf(this)+1]||null}insertBefore(node,ref){if(node.parentNode){let a=node.parentNode.children,i=a.indexOf(node);if(i>=0)a.splice(i,1)}let i=ref?this.children.indexOf(ref):-1;if(i<0)i=this.children.length;this.children.splice(i,0,node);node.parentNode=this}}
 const root=new E, modules=['tide','weather','water','waterEstimate','ferry'].map(k=>{const e=new E;e.dataset.homeModule=k;root.append(e);return e});
 const els=new Map, get=id=>{if(!els.has(id))els.set(id,new E);return els.get(id)};
 const document={getElementById:get,querySelectorAll:()=>modules,createComment:()=>new E,createElement:()=>new E};
 const localStorage={getItem:k=>persisted[k]??null,setItem:(k,v)=>persisted[k]=v};
 const c=vm.createContext({document,localStorage});vm.runInContext(fs.readFileSync('js/home-layout.js','utf8'),c);
 const order=()=>root.children.filter(e=>e.dataset.homeModule).map(e=>e.dataset.homeModule);const visibility=k=>modules.find(e=>e.dataset.homeModule===k).dataset.homeSuppressed;
 const find=k=>get('layoutList').children.flatMap(row=>row.children).find(e=>e.attributes['aria-label']===k);
 return {get,order,visibility,find};
}
let a=create();assert.deepEqual(a.order(),['weather','tide','ferry','water','waterEstimate']);assert.equal(a.visibility('weather'),'false');a.find('隐藏当地天气').onclick();assert.equal(a.visibility('weather'),'true');assert.equal(a.visibility('tide'),'false');
a.find('上移镇扬汽渡').onclick();assert.deepEqual(a.order(),['weather','ferry','tide','water','waterEstimate']);a=create();assert.equal(a.visibility('weather'),'true');assert.deepEqual(a.order(),['weather','ferry','tide','water','waterEstimate']);a.find('显示当地天气').onclick();assert.equal(a.visibility('weather'),'false');a.find('隐藏九曲河水情监控').onclick();a.get('layoutReset').onclick();assert.deepEqual(a.order(),['tide','weather','water','waterEstimate','ferry']);assert.equal(a.visibility('water'),'false');
persisted['tide-home-hidden']=JSON.stringify(['tide','weather','bad','weather']);a=create();assert.equal(a.visibility('tide'),'false');assert.equal(a.visibility('weather'),'true');assert.match(fs.readFileSync('css/app.css','utf8'),/\[data-home-module\]\[data-home-suppressed="true"\]\{display:none!important\}/);
persisted={'tide-home-layout':JSON.stringify(['ferry','water','tide','weather']),'tide-home-hidden':JSON.stringify(['water'])};
a=create();assert.deepEqual(a.order(),['ferry','water','waterEstimate','tide','weather']);assert.equal(a.visibility('water'),'true');assert.equal(a.visibility('waterEstimate'),'true');
a.find('显示每潮引水估算（测试版）').onclick();assert.equal(a.visibility('water'),'true');assert.equal(a.visibility('waterEstimate'),'false');
a.find('上移每潮引水估算（测试版）').onclick();assert.deepEqual(a.order(),['ferry','waterEstimate','water','tide','weather']);a=create();assert.equal(a.visibility('waterEstimate'),'false');assert.equal(a.visibility('water'),'true');
a.find('显示九曲河水情监控').onclick();a.find('隐藏每潮引水估算（测试版）').onclick();assert.equal(a.visibility('water'),'false');assert.equal(a.visibility('waterEstimate'),'true');a.get('layoutReset').onclick();assert.deepEqual(a.order(),['tide','weather','water','waterEstimate','ferry']);assert.equal(a.visibility('waterEstimate'),'false');
console.log('PASS layout order migration, hide/show, persistence, reset and protected tide module');
