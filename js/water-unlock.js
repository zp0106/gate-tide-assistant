/* A local visibility preference, not authentication or access control. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{
 const key='tide-water-estimate-unlocked-v350';
 root.WaterUnlock=api.create({read:()=>localStorage.getItem(key),write:v=>localStorage.setItem(key,v),now:()=>Date.now()});
 const badge=document.getElementById('mainVersion'),notice=document.getElementById('waterUnlockNotice');
 function render(){document.documentElement.dataset.waterUnlocked=String(root.WaterUnlock.isUnlocked())}
 function tap(){if(!root.WaterUnlock.tap())return;render();if(notice){notice.textContent=root.WaterUnlock.isUnlocked()?'每潮引水估算已解锁':'每潮引水估算已隐藏';notice.hidden=false;clearTimeout(tap.timer);tap.timer=setTimeout(()=>{notice.hidden=true},2600)}document.dispatchEvent(new CustomEvent('tide:waterunlock',{detail:root.WaterUnlock.isUnlocked()}))}
 render();if(badge){badge.addEventListener('click',tap);badge.addEventListener('keydown',e=>{if(e.repeat)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();tap()}})}
}})(globalThis,function(){
'use strict';
function create({read,write,now}){let unlocked=false,count=0,last=-Infinity;try{unlocked=read()==='1'}catch{};return {isUnlocked:()=>unlocked,tap(){const t=now();count=t-last>2000?1:count+1;last=t;if(count<7)return false;count=0;last=-Infinity;unlocked=!unlocked;try{write(unlocked?'1':'0')}catch{}return true}}}
return {create};
});
