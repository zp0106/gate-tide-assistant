const assert=require('node:assert/strict'),U=require('../js/water-unlock.js');
let v='',clock=0,u=U.create({read:()=>v,write:x=>{v=x},now:()=>clock});
assert(!u.isUnlocked());
for(let i=0;i<6;i++){clock+=200;u.tap();assert(!u.isUnlocked())}
clock+=200;assert(u.tap());assert(u.isUnlocked());assert.equal(v,'1');
u=U.create({read:()=>v,write:x=>{v=x},now:()=>clock});assert(u.isUnlocked());
clock+=100;u.tap();clock+=2300;u.tap();for(let i=0;i<5;i++){clock+=100;u.tap()}assert(u.isUnlocked());
clock+=100;assert(u.tap());assert(!u.isUnlocked());assert.equal(v,'0');
console.log('PASS seven consecutive taps, timeout, persistence, re-lock');
