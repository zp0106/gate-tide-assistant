const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prior=process.env.TIDE_PRIOR_DIR||path.resolve(root,'../tide352'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const sw=read('sw.js'),html=read('index.html');
assert(!fs.existsSync(path.join(root,'vendor/ocr/tesseract-core-lstm.wasm')),'duplicate standalone WASM omitted');
assert(!html.includes('<script src="./js/water-model-crosscheck.js"'),'pair model is not loaded on home');
assert(!html.includes('<script src="./js/water-day-crosscheck-model.js"'),'day model is not loaded on home');
assert(html.includes('./js/water-assets.js'),'deferred assets entry included');
const callbacks={};const context={self:{addEventListener:(n,f)=>callbacks[n]=f},URL,Request,console};
vm.runInNewContext(sw+';globalThis.check={ASSETS,OCR_ASSETS,LAZY_ASSETS,SHELL_ASSETS};',context);
const {ASSETS,OCR_ASSETS,LAZY_ASSETS,SHELL_ASSETS}=context.check;
assert(!OCR_ASSETS.includes('./vendor/ocr/tesseract-core-lstm.wasm'));
assert.equal(LAZY_ASSETS.length,8);assert(LAZY_ASSETS.every(p=>!SHELL_ASSETS.includes(p)));
assert.equal(ASSETS.length,SHELL_ASSETS.length+LAZY_ASSETS.length);
if(fs.existsSync(prior)){
 const a=fs.readFileSync(path.join(prior,'vendor/ocr/tesseract-core-lstm.wasm'));
 assert(fs.readFileSync(path.join(root,'vendor/ocr/tesseract-core-lstm.wasm.js')).includes(Buffer.from(a.toString('base64'))),'identical embedded runtime bytes');
 for(const p of fs.readdirSync(path.join(prior,'js')).filter(p=>p.startsWith('water-')&&!['water-beta-ui.js'].includes(p)))assert.deepEqual(fs.readFileSync(path.join(root,'js',p)),fs.readFileSync(path.join(prior,'js',p)),p+' unchanged');
}
console.log('PASS duplicate removed, lazy model shell, OCR and algorithms unchanged');
