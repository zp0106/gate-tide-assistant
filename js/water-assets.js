/* Load only on explicit risk consent or screenshot analysis. The six research
 * files and the two existing comparison models are unchanged from V3.5.2. */
(function(root){
'use strict';
let active=null;
function script(global,file){
 if(root[global])return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=new URL('./js/'+file,document.baseURI).href;
  s.onload=()=>root[global]?resolve():reject(Error('识别辅助组件未初始化'));
  s.onerror=()=>{s.remove();reject(Error('识别辅助组件未加载'))};document.head.append(s);
 });
}
function prepare(){
 if(!active)active=Promise.all([script('WaterCrosscheckModel','water-model-crosscheck.js'),script('WaterDayCrosscheckModel','water-day-crosscheck-model.js'),root.WaterResearch.load()]).catch(err=>{active=null;throw err});
 return active;
}
root.WaterAssets={prepare};
})(globalThis);
