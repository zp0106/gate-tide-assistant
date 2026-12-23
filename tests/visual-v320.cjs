const assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const h=read('index.html'),sw=read('sw.js'),css=read('css/visual-320.css');
assert(h.includes('./css/visual-320.css'));
assert(sw.includes("'./css/visual-320.css'"));
for(const x of ['html.dark','.hero','#monthGrid','.weatherArt','#compass','#windGraph','.shortcutLink','nav button','prefers-reduced-motion'])assert(css.includes(x),x);
assert(!/@import|https?:\/\//.test(css.replace(/http:\/\/www.w3.org\/2000\/svg/g,'')),'only local assets');
const E=class{constructor(tag){this.tag=tag;this.children=[];this.attrs={}}setAttribute(k,v){this.attrs[k]=v}append(e){this.children.push(e)}};
const document={createElement:t=>new E(t),createElementNS:(_,t)=>new E(t)};
const icons=new Function('document',read('js/weather-view.js')+';return weatherIcon')(document);
for(const code of [0,1,2,3,45,48,51,55,61,65,71,75,80,85,95,99]){
const icon=icons(code);assert.equal(icon.tag,'svg');assert.equal(icon.attrs['aria-hidden'],'true');assert(icon.children.length>1);
}
assert.equal(icons(null).textContent,'—');
assert.equal(JSON.parse(read('version.json')).version,'3.3.0-beta.1');
console.log('Visual assets and cache checks passed');
